import { expect, test, type Page } from '@playwright/test';
import { checkState } from './support/a11y-sweep';
import { buttonTabKey } from './support/keyboard';
import {
  flush,
  installPausedClock,
  runUntilMyTurn,
  settle,
  slices,
  slicesUntil,
} from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import { handOver, header, yourActions } from './support/table-locators';

// TASK-15.1: the check panel after a Correct lone preflop fold (SPEC-01, SPEC-07..SPEC-11).

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words (A-8): hand 1 deals the user 7s 2d, hand 2 3c 8s, hand 3 8h Ac; each fold is Correct. */
const WORDS = [664, 1, 2, 3];

interface PanelRecord {
  /** performance.now() each time a .check-panel appears and disappears. */
  shownAt: number[];
  hiddenAt: number[];
  /** performance.now() each time the hand result appears. */
  resultAt: number[];
  /** Every .table-header-line text change, and whether a .check-panel was present then. */
  headers: { text: string; at: number; panel: boolean }[];
}

declare global {
  interface Window {
    __panel: PanelRecord;
  }
}

/** Init script: records when the check panel and the result come and go, and every header change. */
function recordPanel(): void {
  const record: PanelRecord = { shownAt: [], hiddenAt: [], resultAt: [], headers: [] };
  window.__panel = record;
  let hadPanel = false;
  let hadResult = false;
  let header: string | null = null;
  new MutationObserver(() => {
    const now = performance.now();
    const hasPanel = document.querySelector('.check-panel') !== null;
    if (hasPanel && !hadPanel) record.shownAt.push(now);
    if (!hasPanel && hadPanel) record.hiddenAt.push(now);
    hadPanel = hasPanel;
    const hasResult = document.querySelector('.hand-result') !== null;
    if (hasResult && !hadResult) record.resultAt.push(now);
    hadResult = hasResult;
    const text = document.querySelector('.table-header-line')?.textContent ?? null;
    if (text !== null && text !== header) record.headers.push({ text, at: now, panel: hasPanel });
    header = text;
  }).observe(document, { subtree: true, childList: true, characterData: true });
}

const record = (page: Page): Promise<PanelRecord> => page.evaluate(() => window.__panel);
const now = (page: Page): Promise<number> => page.evaluate(() => performance.now());
const panel = (page: Page) => page.locator('.check-panel');
const foldButton = (page: Page) =>
  yourActions(page).getByRole('button', { name: 'Fold', exact: true });

async function yourCards(page: Page): Promise<string[]> {
  const cards = await page
    .getByRole('group', { name: 'Your cards' })
    .locator('svg[data-card]')
    .evaluateAll((svgs) => svgs.map((s) => s.getAttribute('data-card') ?? ''));
  return cards.sort();
}

/** After `input` folds: the panel is shown with no fake time advanced since the input. */
async function expectPanelAtOnce(page: Page, input: () => Promise<void>): Promise<void> {
  const before = await now(page);
  const shown = (await record(page)).shownAt.length;
  await input();
  await settle(page);
  await expect(panel(page)).toHaveCount(1);
  await expect(panel(page)).toBeVisible();
  expect(await now(page)).toBe(before);
  const { shownAt } = await record(page);
  expect(shownAt).toHaveLength(shown + 1);
  expect(shownAt.at(-1)).toBe(before);
}

async function nextHandTurn(page: Page, handNumber: number): Promise<void> {
  expect(
    await slicesUntil(page, async () =>
      new RegExp(`Hand #${handNumber}$`).test((await header(page).textContent()) ?? ''),
    ),
  ).toBe(true);
  await runUntilMyTurn(page);
}

test('a Correct lone preflop fold flashes the check panel for 1 s without delaying the next deal', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const tabKey = await buttonTabKey(page);
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(recordPanel);
  await page.goto('/');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();

  // Hand #1: 7-2 offsuit, Fold clicked by an event that leaves focus on Leave table (SPEC-01, SPEC-08).
  await runUntilMyTurn(page);
  await expect(header(page)).toHaveText(/Hand #1$/);
  expect(await yourCards(page)).toEqual(['2d', '7s']);
  const leave = page.getByRole('button', { name: 'Leave table' });
  await leave.focus();
  await expectPanelAtOnce(page, () => foldButton(page).dispatchEvent('click'));
  await expect(handOver(page)).toHaveCount(0);
  const shownAt = (await record(page)).shownAt.at(-1) as number;

  // SPEC-07: square, rounded, black, centred over the felt, with a centred green check.
  const look = await page.evaluate(() => {
    const el = document.querySelector('.check-panel') as HTMLElement;
    const svg = el.querySelector('svg') as SVGSVGElement;
    const path = svg.querySelector('path') as SVGPathElement;
    const felt = (document.querySelector('.table-felt') as HTMLElement).getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const icon = svg.getBoundingClientRect();
    const style = getComputedStyle(el);
    const centre = (r: DOMRect) => [r.left + r.width / 2, r.top + r.height / 2];
    return {
      width: box.width,
      height: box.height,
      radii: [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius,
      ].map((r) => parseFloat(r)),
      background: style.backgroundColor,
      pointerEvents: style.pointerEvents,
      stroke: getComputedStyle(path).stroke,
      panel: centre(box),
      icon: centre(icon),
      felt: centre(felt),
    };
  });
  expect(Math.abs(look.width - look.height)).toBeLessThanOrEqual(0.5);
  for (const radius of look.radii) expect(radius).toBeGreaterThan(0);
  expect(look.background).toBe('rgb(0, 0, 0)');
  expect(look.stroke).toBe('rgb(52, 199, 89)');
  for (const axis of [0, 1]) {
    expect(
      Math.abs((look.icon[axis] as number) - (look.panel[axis] as number)),
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs((look.felt[axis] as number) - (look.panel[axis] as number)),
    ).toBeLessThanOrEqual(1);
  }

  // SPEC-08: focus stays put and the panel is not in the tab order.
  await expect(leave).toBeFocused();
  expect(await panel(page).getAttribute('tabindex')).toBeNull();
  await expect(panel(page).locator('a, button, input, select, textarea, [tabindex]')).toHaveCount(
    0,
  );
  await page.keyboard.press(tabKey);
  expect(await page.evaluate(() => document.activeElement?.closest('.check-panel') !== null)).toBe(
    false,
  );

  // SPEC-09: a click at the panel's centre reaches the control beneath.
  expect(look.pointerEvents).toBe('none');
  await page.evaluate(() => {
    const probe = document.createElement('button');
    probe.id = 'check-panel-probe';
    probe.textContent = 'Probe';
    probe.dataset.clicks = '0';
    Object.assign(probe.style, {
      position: 'absolute',
      left: '50%',
      top: '50%',
      transform: 'translate(-50%, -50%)',
      width: '40px',
      height: '40px',
      zIndex: '1',
    });
    probe.addEventListener('click', () => {
      probe.dataset.clicks = String(Number(probe.dataset.clicks) + 1);
    });
    (document.querySelector('.table-felt') as HTMLElement).append(probe);
  });
  const [x, y] = look.panel as [number, number];
  expect(
    await page.evaluate(({ px, py }) => document.elementFromPoint(px, py)?.id ?? null, {
      px: x,
      py: y,
    }),
  ).toBe('check-panel-probe');
  await page.mouse.click(x, y);
  const probe = page.locator('#check-panel-probe');
  await expect(probe).toHaveAttribute('data-clicks', '1');
  await page.evaluate(() => document.getElementById('check-panel-probe')?.remove());
  await expect(probe).toHaveCount(0);

  // SPEC-11: accessibility and play money with the panel up.
  await expect(panel(page)).toBeVisible();
  expect(await now(page)).toBe(shownAt);
  await checkState(page, 'table:check-panel', 'paused');

  // SPEC-10: still visible at 950 ms, gone by 1050 ms; the next hand 1.5 s after the result, never while visible.
  await slices(page, 19);
  await flush(page);
  await expect(panel(page)).toHaveCount(1);
  await slices(page, 2);
  await flush(page);
  await expect(panel(page)).toHaveCount(0);
  await nextHandTurn(page, 2);
  const hand1 = await record(page);
  const hiddenAt = hand1.hiddenAt[0] as number;
  expect(hiddenAt - shownAt).toBeGreaterThanOrEqual(900);
  expect(hiddenAt - shownAt).toBeLessThanOrEqual(1100);
  const resultAt = hand1.resultAt[0] as number;
  const dealt = hand1.headers.find((h) => /Hand #2$/.test(h.text));
  expect(dealt).toBeDefined();
  expect((dealt?.at as number) - resultAt).toBeGreaterThanOrEqual(1400);
  expect((dealt?.at as number) - resultAt).toBeLessThanOrEqual(1600);
  expect(hiddenAt).toBeLessThan(dealt?.at as number);
  expect(hand1.headers.every((h) => !h.panel)).toBe(true);

  // Hand #2: a real click on Fold.
  expect(await yourCards(page)).toEqual(['3c', '8s']);
  await expectPanelAtOnce(page, () => foldButton(page).click());

  // Hand #3: Enter on the focused Fold button.
  await nextHandTurn(page, 3);
  expect(await yourCards(page)).toEqual(['8h', 'Ac']);
  await foldButton(page).focus();
  await expectPanelAtOnce(page, () => page.keyboard.press('Enter'));

  expect((await record(page)).headers.every((h) => !h.panel)).toBe(true);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
