import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './support/axe';
import { advanceToHand, headerHand, readStore } from './support/hand-records';
import { axeWithPausedClock, installPausedClock, runUntil } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import {
  box,
  checkOrCall,
  enabledActions,
  handOver,
  header,
  tableSection,
} from './support/table-locators';

// TASK-12.7: the Settings "Deck colours" choice (REQ-050.4/050.5), saved at once and read by every card through
// the App-root DeckColoursContext.

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const DEFAULTS = {
  defaultSpeed: 'rapid',
  autoOpenReview: true,
  showOpponentStyles: true,
  fourColourDeck: false,
  botBanter: true,
  cardBack: 'blue',
};
const FOUR_COLOUR = { ...DEFAULTS, fourColourDeck: true };
/** The hands searched for a decided hand or a flop. */
const MAX_HANDS = 5;
/** Computed suit fills of the four-colour deck (SUIT_COLOURS['four-colour']). */
const FOUR_FILLS: Readonly<Record<string, string>> = {
  clubs: 'rgb(29, 107, 53)',
  diamonds: 'rgb(29, 78, 216)',
  hearts: 'rgb(180, 35, 24)',
  spades: 'rgb(17, 17, 17)',
};
/** Forced wide fonts stand in for Linux's wider system fonts (copied from e2e/default-speed.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const displayRegion = (page: Page) => page.getByRole('region', { name: 'Display', exact: true });
const deckGroup = (scope: Page | Locator) => scope.getByRole('group', { name: 'Deck colours' });
const deckRadio = (scope: Page | Locator, name: 'Two-colour' | 'Four-colour') =>
  deckGroup(scope).getByRole('radio', { name, exact: true });
const overlay = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
const settingsControl = (page: Page) =>
  page.locator('.table-header-actions').getByRole('button', { name: 'Settings', exact: true });
const reviewPanel = (page: Page, handNumber: number) =>
  page.getByRole('complementary', { name: `Hand #${handNumber} review` });
const faces = (scope: Locator) => scope.locator('svg[data-card]:not([data-card="back"])');
const cardGroup = (page: Page, name: 'Your cards' | 'Board') =>
  tableSection(page).getByRole('group', { name, exact: true });
const storedSettings = (page: Page): Promise<unknown[]> => page.evaluate(readStore, 'settings');

interface Face {
  card: string;
  deck: string | null;
  suit: string;
  fill: string;
}

/** Each face card in scope: its card, deck mode, suit and computed suit fill. */
function readFaces(scope: Locator): Promise<Face[]> {
  return faces(scope).evaluateAll((svgs) =>
    svgs.map((svg) => {
      const suit = svg.querySelector('g[data-part="suit"]');
      return {
        card: svg.getAttribute('data-card') ?? '',
        deck: svg.getAttribute('data-deck'),
        suit: suit?.getAttribute('data-suit') ?? '',
        fill: suit === null ? '' : getComputedStyle(suit).fill,
      };
    }),
  );
}

/** Every face in scope is drawn four-colour; returns the suits seen. */
async function expectFourColour(scope: Locator, what: string): Promise<string[]> {
  const found = await readFaces(scope);
  expect(found.length, what).toBeGreaterThan(0);
  for (const face of found) {
    expect(face.deck, `${what} ${face.card}`).toBe('four-colour');
    expect(face.fill, `${what} ${face.card}`).toBe(FOUR_FILLS[face.suit]);
  }
  return found.map((face) => face.suit);
}

async function launch(page: Page): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
}

async function openSettings(page: Page): Promise<void> {
  await menu(page)
    .getByRole('button', { name: /^Settings/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeFocused();
  await expect(deckRadio(page, 'Two-colour')).toBeEnabled();
}

/** On the Settings screen: checks Four-colour and waits until the stored record has it. */
async function chooseFourColour(page: Page): Promise<void> {
  await deckRadio(page, 'Four-colour').check();
  await expect.poll(() => storedSettings(page)).toEqual([FOUR_COLOUR]);
}

async function settingsToHome(page: Page): Promise<void> {
  await page.getByRole('button', { name: '← Home' }).click();
  await expect(homeHeading(page)).toBeFocused();
}

/** From Home: New game with defaults, Start game. */
async function startGame(page: Page): Promise<void> {
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(header(page)).toBeVisible();
}

/** Runs fake slices until it is the user's turn ('turn') or the hand's result is shown ('over'). */
function nextTurnOrResult(page: Page): Promise<'turn' | 'over'> {
  return runUntil(
    page,
    async () => {
      if ((await handOver(page).count()) > 0) return 'over';
      return (await enabledActions(page).count()) > 0 ? 'turn' : null;
    },
    { label: 'nextTurnOrResult: no turn or result' },
  );
}

/** Plays the current hand to its result by checking or calling; returns the user's decisions. */
async function playOut(page: Page): Promise<number> {
  let decisions = 0;
  for (; (await nextTurnOrResult(page)) === 'turn'; decisions++) await checkOrCall(page);
  return decisions;
}

test('a fresh install shows Two-colour selected in the Display section', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.setViewportSize({ width: 1280, height: 720 });
  await launch(page);
  await openSettings(page);

  const display = displayRegion(page);
  await expect(deckGroup(display)).toBeVisible();
  await expect(deckRadio(display, 'Two-colour')).toBeChecked();
  await expect(deckRadio(display, 'Two-colour')).toBeEnabled();
  await expect(deckRadio(display, 'Four-colour')).not.toBeChecked();
  expect(await storedSettings(page)).toEqual([DEFAULTS]);
  await expectNoSeriousAxeViolations(page);

  for (const [font, css] of FONTS) {
    if (css !== null) await page.addStyleTag({ content: css });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const section = await box(display);
    for (const name of ['Two-colour', 'Four-colour'] as const) {
      const radio = await box(deckRadio(display, name));
      expect(radio.width, `${font} ${name}`).toBeGreaterThanOrEqual(44);
      expect(radio.height, `${font} ${name}`).toBeGreaterThanOrEqual(44);
      const label = await box(deckGroup(display).locator('label').filter({ hasText: name }));
      expect(label.x, `${font} ${name}`).toBeGreaterThanOrEqual(section.x);
      expect(label.y, `${font} ${name}`).toBeGreaterThanOrEqual(section.y);
      expect(label.x + label.width, `${font} ${name}`).toBeLessThanOrEqual(
        section.x + section.width,
      );
      expect(label.y + label.height, `${font} ${name}`).toBeLessThanOrEqual(
        section.y + section.height,
      );
    }
    expect(
      await display.evaluate((el) => el.scrollWidth - el.clientWidth),
      font,
    ).toBeLessThanOrEqual(0);
  }

  await deckRadio(display, 'Two-colour').focus();
  await page.keyboard.press('ArrowRight');
  await expect(deckRadio(display, 'Four-colour')).toBeChecked();
  await expect(deckRadio(display, 'Four-colour')).toBeFocused();
  await expect.poll(() => storedSettings(page)).toEqual([FOUR_COLOUR]);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test.describe('at the table', () => {
  test.beforeEach(async ({ page }) => {
    await installPausedClock(page);
    await page.addInitScript(stubReplayWords, WORDS);
  });

  test('with Four-colour chosen in settings the table and the review panel draw four colours', async ({
    page,
  }) => {
    await launch(page);
    await openSettings(page);
    await chooseFourColour(page);
    await settingsToHome(page);
    await startGame(page);

    const seen = new Set<string>();
    let reviewed = 0;
    for (let handNumber = 1; !(seen.has('clubs') && seen.has('diamonds')); handNumber++) {
      expect(handNumber, `no club and diamond in decided hands 1-${MAX_HANDS}`).toBeLessThanOrEqual(
        MAX_HANDS,
      );
      await advanceToHand(page, handNumber, () => page.clock.runFor(50));
      if ((await playOut(page)) === 0) continue;
      const panel = reviewPanel(page, handNumber);
      await expect(panel).toBeVisible();
      for (const suit of await expectFourColour(tableSection(page), `hand ${handNumber} table`))
        seen.add(suit);
      for (const suit of await expectFourColour(panel, `hand ${handNumber} review`)) seen.add(suit);
      if (reviewed++ === 0) await axeWithPausedClock(page);
    }
  });

  test('Four-colour is kept after a relaunch and the next game draws four colours', async ({
    page,
  }) => {
    await launch(page);
    await openSettings(page);
    await chooseFourColour(page);

    await page.reload();
    await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
    await openSettings(page);
    await expect(deckRadio(page, 'Four-colour')).toBeEnabled();
    await expect(deckRadio(page, 'Four-colour')).toBeChecked();
    await expect(deckRadio(page, 'Two-colour')).not.toBeChecked();
    expect(await storedSettings(page)).toEqual([FOUR_COLOUR]);

    await settingsToHome(page);
    await startGame(page);
    for (let handNumber = 1; ; handNumber++) {
      expect(handNumber, `no user turn in hands 1-${MAX_HANDS}`).toBeLessThanOrEqual(MAX_HANDS);
      await advanceToHand(page, handNumber, () => page.clock.runFor(50));
      if ((await nextTurnOrResult(page)) === 'turn') break;
    }
    await expect(faces(cardGroup(page, 'Your cards'))).toHaveCount(2);
    await expectFourColour(cardGroup(page, 'Your cards'), 'Your cards');
  });

  test("choosing Four-colour in the overlay during a hand redraws that hand's cards", async ({
    page,
  }) => {
    await launch(page);
    await startGame(page);

    const board = cardGroup(page, 'Board');
    for (let handNumber = 1; ; handNumber++) {
      expect(handNumber, `no flop on the user's turn in hands 1-${MAX_HANDS}`).toBeLessThanOrEqual(
        MAX_HANDS,
      );
      await advanceToHand(page, handNumber, () => page.clock.runFor(50));
      let state = await nextTurnOrResult(page);
      while (state === 'turn' && (await faces(board).count()) < 3) {
        await checkOrCall(page);
        state = await nextTurnOrResult(page);
      }
      if (state === 'turn') break;
    }

    const handNumber = await headerHand(page);
    expect(handNumber).not.toBeNull();
    const yours = cardGroup(page, 'Your cards');
    const before = { yours: await readFaces(yours), board: await readFaces(board) };
    expect(before.yours).toHaveLength(2);
    for (const face of [...before.yours, ...before.board]) expect(face.deck).toBe('two-colour');

    await settingsControl(page).click();
    await expect(overlay(page)).toBeVisible();
    await expect(deckRadio(overlay(page), 'Four-colour')).toBeEnabled();
    await deckRadio(overlay(page), 'Four-colour').check();
    await expect(deckRadio(overlay(page), 'Four-colour')).toBeChecked();
    await overlay(page).getByRole('button', { name: 'Close', exact: true }).click();
    await expect(overlay(page)).toBeHidden();

    await expect(header(page)).toHaveText(new RegExp(`Hand #${handNumber}$`));
    const cards = (faces: Face[]) => faces.map((face) => face.card);
    expect(cards(await readFaces(yours))).toEqual(cards(before.yours));
    expect(cards(await readFaces(board))).toEqual(cards(before.board));
    await expectFourColour(yours, 'Your cards');
    await expectFourColour(board, 'Board');
    await expect.poll(() => storedSettings(page)).toEqual([FOUR_COLOUR]);
  });
});
