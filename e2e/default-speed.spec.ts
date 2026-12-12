import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './support/axe';
import { readStore, storedSessions } from './support/hand-records';

// TASK-12.5: the Settings "Default speed" choice, saved at once and used by the next Game Config only.

const ORIGIN = 'http://localhost:4173';
const DEFAULTS = {
  defaultSpeed: 'rapid',
  autoOpenReview: true,
  showOpponentStyles: true,
  fourColourDeck: false,
  botBanter: true,
  cardBack: 'blue',
};
/** Forced wide fonts stand in for Linux's wider system fonts (copied from e2e/hint-labels.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];
const VIEWPORT = { width: 1280, height: 720 } as const;

type Json = Record<string, unknown>;

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const configHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'New game' });
const tableSection = (page: Page) => page.getByRole('region', { name: 'Table' });
const endDialog = (page: Page) => page.getByRole('dialog', { name: 'End your paused session?' });
const defaultSpeed = (page: Page) => page.getByRole('group', { name: 'Default speed' });
const defaultRadio = (page: Page, name: string) =>
  defaultSpeed(page).getByRole('radio', { name, exact: true });
/** Game Config's and the table header's Speed group (never on Settings). */
const speedRadio = (page: Page, name: string) =>
  page
    .getByRole('radiogroup', { name: 'Speed', exact: true })
    .getByRole('radio', { name, exact: true });

const storedSettings = (page: Page): Promise<unknown[]> => page.evaluate(readStore, 'settings');

async function launch(page: Page): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
}

async function openSettings(page: Page): Promise<void> {
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await menu(page)
    .getByRole('button', { name: /^Settings/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeFocused();
}

async function settingsToHome(page: Page): Promise<void> {
  await page.getByRole('button', { name: '← Home' }).click();
  await expect(homeHeading(page)).toBeFocused();
}

async function tableToHome(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(homeHeading(page)).toBeFocused();
}

async function openGameConfig(page: Page): Promise<void> {
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await expect(configHeading(page)).toBeVisible();
}

/** In Settings: clicks the Default speed `name` and waits until the stored record has `value`. */
async function chooseDefault(page: Page, name: string, value: string): Promise<void> {
  await expect(defaultRadio(page, name)).toBeEnabled();
  await defaultRadio(page, name).click();
  await expect(defaultRadio(page, name)).toBeChecked();
  await expect.poll(() => storedSettings(page)).toEqual([{ ...DEFAULTS, defaultSpeed: value }]);
}

async function expectConfigSpeed(page: Page, checked: string, unchecked: string): Promise<void> {
  await expect(speedRadio(page, checked)).toBeChecked();
  await expect(speedRadio(page, unchecked)).not.toBeChecked();
}

/** From Game Config: Start game and wait for the new table's stored session; returns its config.speed. */
async function startAndStoredSpeed(page: Page): Promise<unknown> {
  const before = new Set((await storedSessions(page)).map((s) => s.sessionId));
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await tableSection(page).or(endDialog(page)).first().waitFor();
  if (await endDialog(page).isVisible()) {
    await endDialog(page).getByRole('button', { name: 'End session and start' }).click();
  }
  await expect(tableSection(page)).toBeVisible();
  let fresh: Json | undefined;
  await expect
    .poll(async () => {
      fresh = (await storedSessions(page)).find((s) => !before.has(s.sessionId));
      return fresh !== undefined;
    })
    .toBe(true);
  return (fresh?.config as Json | undefined)?.speed;
}

async function box(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const rect = await locator.boundingBox();
  if (rect === null) throw new Error('Not laid out');
  return rect;
}

test('a fresh install shows Default speed with Rapid selected', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await launch(page);
  await openSettings(page);

  await expect(defaultSpeed(page).getByRole('radio')).toHaveCount(2);
  const names = await defaultSpeed(page)
    .getByRole('radio')
    .evaluateAll((els) => els.map((el) => (el as HTMLInputElement).labels?.[0]?.textContent ?? ''));
  expect(names).toEqual(['Rapid', 'Realistic']);
  await expect(defaultRadio(page, 'Rapid')).toBeChecked();
  await expect(defaultRadio(page, 'Rapid')).toBeEnabled();
  await expect(defaultRadio(page, 'Realistic')).not.toBeChecked();
  expect(await storedSettings(page)).toEqual([DEFAULTS]);
  await expectNoSeriousAxeViolations(page);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test("Game Config pre-selects the Settings default, not the last session's speed", async ({
  page,
}) => {
  await launch(page);

  // (a) Last session Rapid, default Realistic.
  await openGameConfig(page);
  await expectConfigSpeed(page, 'Rapid', 'Realistic');
  expect(await startAndStoredSpeed(page)).toBe('rapid');
  await tableToHome(page);
  await openSettings(page);
  await chooseDefault(page, 'Realistic', 'realistic');
  await settingsToHome(page);
  await openGameConfig(page);
  await expectConfigSpeed(page, 'Realistic', 'Rapid');

  // (b) Last session Realistic, default Rapid.
  expect(await startAndStoredSpeed(page)).toBe('realistic');
  await tableToHome(page);
  await openSettings(page);
  await chooseDefault(page, 'Rapid', 'rapid');
  await settingsToHome(page);
  await openGameConfig(page);
  await expectConfigSpeed(page, 'Rapid', 'Realistic');
});

test('Realistic is kept across a relaunch in Settings and Game Config', async ({
  page,
  context,
}) => {
  await launch(page);
  await openSettings(page);
  await chooseDefault(page, 'Realistic', 'realistic');
  await page.close();

  const relaunched = await context.newPage();
  await launch(relaunched);
  await openSettings(relaunched);
  await expect(defaultRadio(relaunched, 'Realistic')).toBeEnabled();
  await expect(defaultRadio(relaunched, 'Realistic')).toBeChecked();
  await expect(defaultRadio(relaunched, 'Rapid')).not.toBeChecked();
  await settingsToHome(relaunched);
  await openGameConfig(relaunched);
  await expectConfigSpeed(relaunched, 'Realistic', 'Rapid');
});

test('a default changed mid-session leaves the session at its speed and applies to the next Game Config', async ({
  page,
}) => {
  await launch(page);
  await openGameConfig(page);
  expect(await startAndStoredSpeed(page)).toBe('rapid');

  await tableToHome(page);
  await openSettings(page);
  await chooseDefault(page, 'Realistic', 'realistic');
  await settingsToHome(page);
  await page.getByRole('button', { name: /^Resume session/ }).click();
  await expect(tableSection(page)).toBeVisible();
  await expect(speedRadio(page, 'Rapid')).toBeChecked();
  await expect(speedRadio(page, 'Realistic')).not.toBeChecked();
  const sessions = await storedSessions(page);
  expect((sessions.at(-1)?.config as Json | undefined)?.speed).toBe('rapid');

  await tableToHome(page);
  await openGameConfig(page);
  await expectConfigSpeed(page, 'Realistic', 'Rapid');
});

test('Default speed works from the keyboard and fits at 1280x720 with wide fonts', async ({
  page,
}) => {
  await launch(page);
  await openSettings(page);
  await expect(defaultRadio(page, 'Rapid')).toBeEnabled();
  await defaultRadio(page, 'Rapid').focus();
  await page.keyboard.press('ArrowRight');
  await expect(defaultRadio(page, 'Realistic')).toBeChecked();
  await expect(defaultRadio(page, 'Realistic')).toBeFocused();
  await expect
    .poll(() => storedSettings(page))
    .toEqual([{ ...DEFAULTS, defaultSpeed: 'realistic' }]);

  await page.setViewportSize(VIEWPORT);
  for (const [fonts, css] of FONTS) {
    const label = `${VIEWPORT.width}x${VIEWPORT.height} ${fonts}`;
    await launch(page);
    await openSettings(page);
    if (css !== null) await page.addStyleTag({ content: css });
    const play = page.getByRole('region', { name: 'Play', exact: true });
    const labels = defaultSpeed(page).locator('label');
    await expect(labels).toHaveCount(2);
    const section = await box(play);
    const rapid = await box(labels.nth(0));
    const realistic = await box(labels.nth(1));
    expect(realistic.y, label).toBe(rapid.y);
    for (const rect of [rapid, realistic]) {
      expect(rect.x, label).toBeGreaterThanOrEqual(section.x);
      expect(rect.y, label).toBeGreaterThanOrEqual(section.y);
      expect(rect.x + rect.width, label).toBeLessThanOrEqual(section.x + section.width);
      expect(rect.y + rect.height, label).toBeLessThanOrEqual(section.y + section.height);
    }
    expect(await play.evaluate((el) => el.scrollWidth - el.clientWidth), label).toBeLessThanOrEqual(
      0,
    );
    for (const radio of await defaultSpeed(page).getByRole('radio').all()) {
      const rect = await box(radio);
      expect(rect.width, label).toBeGreaterThanOrEqual(44);
      expect(rect.height, label).toBeGreaterThanOrEqual(44);
    }
  }
});
