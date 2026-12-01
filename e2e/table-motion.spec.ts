import { expect, test, type Page } from '@playwright/test';
import { MOTION_MS } from '../src/table/motion';
import { expectNoSeriousAxeViolations } from './support/axe';
import { installPausedClock, runUntil } from './support/paused-clock';
import { buildTableScenes, openTableScene, stubReplayWords } from './support/table-harness-bundle';
import { checkOrCall, header, nextTurnPaused, yourActions } from './support/table-locators';

// TASK-4.6: deals, chips to the pot and the pot to the winner animate over the final state, at the session's
// speed, never holding the action bar back; reduce motion turns them off. Durations are the Web Animations'
// active durations (A-1), logged by recordMotion as each animation starts.

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words, as in seat-chips.spec.ts. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const RAPID_LIMIT_MS = 250;
const REALISTIC_LIMIT_MS = 600;

interface MotionEntry {
  id: string;
  activeDuration: number;
  delay: number;
  at: number;
  barEnabled: boolean;
}

interface StepResult {
  added: MotionEntry[];
  running: number;
  ghosts: number;
  /** svg[data-card] in the Seats list. */
  seatCards: number;
}

declare global {
  interface Window {
    __motion: MotionEntry[];
    __motionWrapped?: boolean;
    __tlhStep: () => void;
  }
}

/** Init script (or evaluate): logs every Element.animate call as it starts. */
function recordMotion(): void {
  window.__motion = [];
  // setContent keeps the window, so a second scene on the page must not wrap the wrapper.
  if (window.__motionWrapped) return;
  window.__motionWrapped = true;
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (this: Element, ...args: Parameters<typeof animate>) {
    const animation = Reflect.apply(animate, this, args) as Animation;
    const effect = animation.effect;
    window.__motion.push({
      id: animation.id,
      activeDuration: Number(effect?.getComputedTiming().activeDuration),
      delay: Number(effect?.getTiming().delay ?? 0),
      at: Number(document.timeline.currentTime),
      barEnabled:
        document.querySelector('[aria-label="Your actions"] button:not(:disabled)') !== null,
    });
    return animation;
  } as typeof animate;
}

let scenes: string;
test.beforeAll(async () => {
  scenes = await buildTableScenes();
});

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
});

async function openMotionScene(page: Page): Promise<void> {
  await openTableScene(page, scenes, 'motion');
  await page.evaluate(recordMotion);
}

/** One __tlhStep: the entries it logged, the running animations and the ghosts right after it. */
function step(page: Page): Promise<StepResult> {
  return page.evaluate(() => {
    const before = window.__motion.length;
    window.__tlhStep();
    return {
      added: window.__motion.slice(before),
      running: document.getAnimations().filter((a) => a.playState === 'running').length,
      ghosts: document.querySelectorAll('.motion-chips').length,
      seatCards: document.querySelectorAll('ul[aria-label="Seats"] svg[data-card]').length,
    };
  });
}

async function steps(page: Page, count: number): Promise<StepResult[]> {
  const results: StepResult[] = [];
  for (let i = 0; i < count; i++) results.push(await step(page));
  return results;
}

const ids = (entries: readonly MotionEntry[]): string[] => entries.map((e) => e.id).sort();
const of = (entries: readonly MotionEntry[], id: string) => entries.filter((e) => e.id === id);
const motionLog = (page: Page) => page.evaluate(() => window.__motion);
const tableSpeed = (page: Page, name: string) =>
  page
    .locator('.table-header')
    .getByRole('radiogroup', { name: 'Speed' })
    .getByRole('radio', { name, exact: true });

test('dealing, chips to the pot and the pot to the winner each animate', async ({ page }) => {
  await openMotionScene(page);
  const [dealt, afterFold, afterUser, flop, bet, win] = (await steps(page, 6)) as [
    StepResult,
    StepResult,
    StepResult,
    StepResult,
    StepResult,
    StepResult,
  ];
  // Step 0→1: the hole cards, one entry per card in the Seats list: the user's 2 and 4 bot backs (seat 3 has
  // already folded in MOTION_HISTORY[1]).
  expect(dealt.seatCards).toBe(6);
  expect(ids(dealt.added)).toEqual(Array(dealt.seatCards).fill('deal'));
  expect(afterFold.added).toEqual([]);
  expect(afterUser.added).toEqual([]);
  // Step 3→4: the flop and the four preflop bets.
  expect(of(flop.added, 'deal')).toHaveLength(3);
  expect(of(flop.added, 'chips-to-pot')).toHaveLength(4);
  expect(flop.added).toHaveLength(7);
  expect(flop.ghosts).toBe(4);
  expect(bet.added).toEqual([]);
  // Step 5→6: the user's bet to the pot, then the pot to the user (D-2).
  expect(ids(win.added)).toEqual(['chips-to-pot', 'pot-to-winner']);
  expect(of(win.added, 'pot-to-winner')[0]?.delay).toBe(MOTION_MS.rapid);
  for (const animated of [dealt, flop, win]) {
    expect(animated.running).toBeGreaterThanOrEqual(animated.added.length);
  }
  const log = await motionLog(page);
  expect(log).toHaveLength(15);
  for (const entry of log) {
    expect(entry.activeDuration, entry.id).toBe(MOTION_MS.rapid);
    expect(entry.activeDuration, entry.id).toBeLessThanOrEqual(RAPID_LIMIT_MS);
    if (entry.id !== 'pot-to-winner') expect(entry.delay, entry.id).toBe(0);
  }
  await expect(page.locator('.motion-chips')).toHaveCount(0, { timeout: 2000 });
});

test('at Realistic each animation lasts at most 600 ms', async ({ page }) => {
  await openMotionScene(page);
  await tableSpeed(page, 'Realistic').check();
  await steps(page, 6);
  const log = await motionLog(page);
  expect(new Set(log.map((e) => e.id))).toEqual(new Set(['deal', 'chips-to-pot', 'pot-to-winner']));
  for (const entry of log) {
    expect(entry.activeDuration, entry.id).toBe(MOTION_MS.realistic);
    expect(entry.activeDuration, entry.id).toBeLessThanOrEqual(REALISTIC_LIMIT_MS);
  }
});

test('changing to Realistic mid-session gives the next deal the Realistic duration', async ({
  page,
}) => {
  await openMotionScene(page);
  const [dealt] = await steps(page, 3);
  await tableSpeed(page, 'Realistic').check();
  const flop = await step(page);
  expect(dealt?.added).toHaveLength(6);
  for (const entry of dealt?.added ?? []) expect(entry.activeDuration).toBe(MOTION_MS.rapid);
  expect(of(flop.added, 'deal')).toHaveLength(3);
  expect(of(flop.added, 'chips-to-pot')).toHaveLength(4);
  for (const entry of flop.added) {
    expect(entry.activeDuration, entry.id).toBe(MOTION_MS.realistic);
    expect(entry.activeDuration, entry.id).toBeLessThanOrEqual(REALISTIC_LIMIT_MS);
  }
});

/** Right after a step under reduce motion: nothing logged or running, no ghost, nothing moved. */
async function expectStill(page: Page, label: string): Promise<void> {
  const state = await page.evaluate(() => ({
    logged: window.__motion.length,
    animations: document.getAnimations().length,
    ghosts: document.querySelectorAll('.motion-chips').length,
    translates: [...document.querySelectorAll('svg[data-card], [data-part="won"]')].map(
      (el) => getComputedStyle(el).translate,
    ),
  }));
  expect(state.logged, label).toBe(0);
  expect(state.animations, label).toBe(0);
  expect(state.ghosts, label).toBe(0);
  for (const translate of state.translates) expect(translate, label).toBe('none');
}

test('with reduce motion on no animation or transition runs', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openMotionScene(page);
  for (let i = 1; i <= 6; i++) {
    await page.evaluate(() => window.__tlhStep());
    await expectStill(page, `step ${i}`);
  }
  // Step 6's final state at once: the flop and the user's $22.
  await expect(page.getByRole('group', { name: 'Board' }).locator('svg[data-card]')).toHaveCount(3);
  await expect(
    page.locator('li[data-seat="5"] > [data-part="won"] [data-part="chip-amount"]'),
  ).toHaveText('$22');

  // Reacting to change: reduce motion turned on between changes stops the next one.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openMotionScene(page);
  const [dealt] = await steps(page, 3);
  expect(dealt?.added.length).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const flop = await step(page);
  expect(flop.added).toEqual([]);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await expect(page.locator('.motion-chips')).toHaveCount(0);
});

test('the action bar is enabled when the flop deal starts at both speeds', async ({ page }) => {
  for (const speed of ['Rapid', 'Realistic'] as const) {
    await openMotionScene(page);
    await tableSpeed(page, speed).check();
    await steps(page, 3);
    const flop = await step(page);
    const deals = of(flop.added, 'deal');
    expect(deals, speed).toHaveLength(3);
    for (const entry of deals) expect(entry.barEnabled, speed).toBe(true);
    await expect(
      yourActions(page).getByRole('button', { name: 'Check', exact: true }),
    ).toBeEnabled();
  }
});

test('the bar is enabled while an earlier animation is still running', async ({ page }) => {
  await openMotionScene(page);
  await tableSpeed(page, 'Realistic').check();
  const seen = await page.evaluate(() => {
    window.__tlhStep();
    window.__tlhStep();
    const fold = [
      ...document.querySelectorAll<HTMLButtonElement>('[aria-label="Your actions"] button'),
    ].find((b) => b.textContent === 'Fold');
    return {
      runningDeals: document
        .getAnimations()
        .filter((a) => a.id === 'deal' && a.playState === 'running').length,
      foldEnabled: fold !== undefined && !fold.disabled,
      durations: window.__motion.map((e) => e.activeDuration),
    };
  });
  expect(seen.runningDeals).toBeGreaterThanOrEqual(1);
  expect(seen.foldEnabled).toBe(true);
  for (const ms of seen.durations) expect(ms).toBe(MOTION_MS.realistic);
  await expectNoSeriousAxeViolations(page);
  await steps(page, 2);
  await expectNoSeriousAxeViolations(page);
});

const dealNextButton = (page: Page) => page.getByRole('button', { name: 'Deal next hand' });

async function handNumber(page: Page): Promise<number> {
  const text = (await header(page).textContent()) ?? '';
  return Number(/Hand #(\d+)$/.exec(text)?.[1]);
}

/** Under the paused clock: check or call at each turn until the hand is over. */
async function playOutHand(page: Page): Promise<void> {
  while ((await nextTurnPaused(page)) === 'user') await checkOrCall(page);
}

/** From hand `n`'s result to hand n + 1 (as e2e/table-speed.spec.ts). */
async function toNextHand(page: Page, n: number): Promise<void> {
  const next = header(page).filter({ hasText: new RegExp(`Hand #${n + 1}$`) });
  await runUntil(page, async () => (await dealNextButton(page).or(next).count()) > 0, {
    label: `hand ${n + 1} not reached`,
  });
  if ((await dealNextButton(page).count()) > 0) await dealNextButton(page).click();
  await expect(next).toBeVisible();
}

test('a live Rapid session animates all three events and then plays the next deal at the Realistic duration', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(recordMotion);
  await page.goto('/');
  await page.getByRole('button', { name: /^New game/ }).click();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();

  const kinds = async () => new Set((await motionLog(page)).map((e) => e.id));
  for (let hands = 0; hands < 5 && (await kinds()).size < 3; hands++) {
    await playOutHand(page);
    if ((await kinds()).size < 3) await toNextHand(page, await handNumber(page));
  }
  expect(await kinds()).toEqual(new Set(['deal', 'chips-to-pot', 'pot-to-winner']));
  for (const entry of await motionLog(page)) {
    expect(entry.activeDuration, entry.id).toBe(MOTION_MS.rapid);
    expect(entry.activeDuration, entry.id).toBeLessThanOrEqual(RAPID_LIMIT_MS);
  }

  // Mid-session: Realistic during a hand, then the next deal plays at the Realistic duration.
  const hand = await handNumber(page);
  await toNextHand(page, hand);
  expect(await nextTurnPaused(page)).toBe('user');
  await tableSpeed(page, 'Realistic').check();
  await playOutHand(page);
  const switched = (await motionLog(page)).length;
  await toNextHand(page, hand + 1);
  const nextDeal = (await motionLog(page)).slice(switched).find((e) => e.id === 'deal');
  expect(nextDeal?.activeDuration).toBe(MOTION_MS.realistic);
  expect(nextDeal?.activeDuration).toBeLessThanOrEqual(REALISTIC_LIMIT_MS);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
