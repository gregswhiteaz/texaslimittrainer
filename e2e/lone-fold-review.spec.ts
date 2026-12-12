import { expect, test, type Page } from '@playwright/test';
import { checkState } from './support/a11y-sweep';
import { readStore } from './support/hand-records';
import {
  installPausedClock,
  runUntil,
  runUntilMyTurn,
  settle,
  slices,
  slicesUntil,
} from './support/paused-clock';
import { stubReplayWords, stubSeatingWords } from './support/table-harness-bundle';
import { handOver, header, yourActions } from './support/table-locators';

// TASK-15.2: a lone preflop fold graded Minor or Major opens the Hand Review and waits for Deal next hand
// (SPEC-01, SPEC-04..SPEC-06, SPEC-09).

const ORIGIN = 'http://localhost:4173';
const LABEL = 'Open the hand review panel after every hand';

interface Case {
  readonly name: string;
  readonly game: 'Cash game' | 'Sit-and-go';
  readonly speed: 'Rapid' | 'Realistic';
  readonly autoOpen: boolean;
  readonly words: readonly number[];
  /** stubSeatingWords, or none for the default seating (user seat 5, button 6). */
  readonly seating: readonly number[] | null;
  readonly cards: readonly string[];
  readonly advice: string | RegExp;
  readonly grade: 'Major error' | 'Minor error';
  readonly explanation: RegExp;
  /** The hand ends at the fold (folded to the user in the small blind). */
  readonly endsAtFold: boolean;
}

const ACES = {
  words: [189, 1, 2, 3],
  seating: null,
  cards: ['Ac', 'As'],
  grade: 'Major error',
  explanation: /^No one has entered the pot yet and you sit in the cutoff \(CO\)/,
  endsAtFold: false,
} as const;
const TWOS = {
  words: [1353, 1, 2, 3],
  seating: [0, 4],
  cards: ['2d', '2h'],
  advice: /^Raise to /,
  grade: 'Minor error',
  explanation: /Calling is also fine/,
  endsAtFold: true,
} as const;

const CASES: readonly Case[] = [
  {
    ...ACES,
    name: 'cash, Rapid, aces, auto-open on',
    game: 'Cash game',
    speed: 'Rapid',
    autoOpen: true,
    advice: 'Raise to $8',
  },
  {
    ...TWOS,
    name: 'cash, Realistic, small-blind twos, auto-open off',
    game: 'Cash game',
    speed: 'Realistic',
    autoOpen: false,
  },
  {
    ...ACES,
    name: 'sit-and-go, Rapid, aces, auto-open off',
    game: 'Sit-and-go',
    speed: 'Rapid',
    autoOpen: false,
    advice: /^Raise to /,
  },
  {
    ...TWOS,
    name: 'sit-and-go, Realistic, small-blind twos, auto-open on',
    game: 'Sit-and-go',
    speed: 'Realistic',
    autoOpen: true,
  },
];

declare global {
  interface Window {
    /** Class names of every .check-panel or .review-badge added to the page. */
    __added: string[];
  }
}

/** Init script: records any check panel or review badge that is ever added. */
function recordAdded(): void {
  window.__added = [];
  new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (!(node instanceof Element)) continue;
        for (const el of [node, ...node.querySelectorAll('*')]) {
          if (el.matches('.check-panel, .review-badge')) window.__added.push(el.className);
        }
      }
    }
  }).observe(document, { subtree: true, childList: true });
}

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const reviewPanel = (page: Page) => page.locator('aside.review-panel');
const dealNext = (page: Page) => page.getByRole('button', { name: 'Deal next hand', exact: true });
const added = (page: Page): Promise<string[]> => page.evaluate(() => window.__added);

async function yourCards(page: Page): Promise<string[]> {
  const cards = await page
    .getByRole('group', { name: 'Your cards' })
    .locator('svg[data-card]')
    .evaluateAll((svgs) => svgs.map((s) => s.getAttribute('data-card') ?? ''));
  return cards.sort();
}

async function turnOffAutoOpen(page: Page): Promise<void> {
  await menu(page)
    .getByRole('button', { name: /^Settings/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  const toggle = page
    .getByRole('region', { name: 'Play', exact: true })
    .getByRole('checkbox', { name: LABEL });
  await expect(toggle).toBeEnabled();
  await toggle.uncheck();
  await expect
    .poll(async () => (await page.evaluate(readStore, 'settings')) as unknown)
    .toEqual([expect.objectContaining({ autoOpenReview: false })]);
  await page.getByRole('button', { name: '← Home' }).click();
}

for (const c of CASES) {
  test(`a wrong lone preflop fold opens the review and waits for Deal next hand (${c.name})`, async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    await installPausedClock(page);
    await page.addInitScript(stubReplayWords, c.words);
    if (c.seating !== null) await page.addInitScript(stubSeatingWords, c.seating);
    await page.addInitScript(recordAdded);
    await page.goto('/');
    await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
    if (!c.autoOpen) await turnOffAutoOpen(page);

    await menu(page)
      .getByRole('button', { name: /^New game/ })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
    await page.getByRole('radio', { name: c.game, exact: true }).check();
    await page
      .getByRole('radiogroup', { name: 'Speed', exact: true })
      .getByRole('radio', { name: c.speed, exact: true })
      .check();
    // Every bot TAG, as seatSession's default seats: the line-up the pinned words were found with (SPEC-02).
    const styles = page.locator('.config-seats select');
    await expect(styles).toHaveCount(5);
    for (const select of await styles.all()) await select.selectOption('TAG');
    await page.getByRole('button', { name: 'Start game', exact: true }).click();

    await runUntilMyTurn(page);
    await expect(header(page)).toHaveText(/Hand #1$/);
    expect(await yourCards(page)).toEqual(c.cards);
    expect(await added(page)).toEqual([]);
    await yourActions(page).getByRole('button', { name: 'Fold', exact: true }).click();
    if (c.endsAtFold) {
      await expect(handOver(page)).toBeVisible();
    } else {
      await runUntil(page, async () => (await handOver(page).count()) > 0, {
        label: 'hand #1 has no result',
      });
    }
    await settle(page);

    // SPEC-01 / SPEC-04: one entry for the fold, whatever the auto-open setting.
    await expect(reviewPanel(page)).toBeVisible();
    const entry = reviewPanel(page).locator('li[data-entry]');
    await expect(entry).toHaveCount(1);
    const part = (name: string) => entry.locator(`[data-part="${name}"]`);
    await expect(part('street')).toHaveText('Preflop');
    await expect(part('you')).toHaveText('Fold');
    await expect(part('advice')).toHaveText(c.advice);
    await expect(part('grade')).toHaveText(c.grade);
    await expect(part('explanation')).toHaveText(c.explanation);
    await expect(page.locator('.review-badge')).toHaveCount(0);

    // SPEC-09: accessibility and play money with the review open.
    if (c.game === 'Cash game' && c.speed === 'Rapid') {
      await checkState(page, 'table:lone-fold-review', 'paused');
    }

    // SPEC-05: 5 s with no input deals nothing; Deal next hand does.
    await slices(page, 100);
    await settle(page);
    await expect(header(page)).toHaveText(/Hand #1$/);
    await expect(reviewPanel(page)).toBeVisible();
    await expect(dealNext(page)).toBeVisible();
    await dealNext(page).click();
    expect(
      await slicesUntil(page, async () =>
        /Hand #2$/.test((await header(page).textContent()) ?? ''),
      ),
    ).toBe(true);

    // SPEC-06: no check panel and no badge from the fold to the deal of hand #2.
    expect(await added(page)).toEqual([]);
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
  });
}
