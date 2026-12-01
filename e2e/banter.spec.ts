import { expect, test, type Page } from '@playwright/test';
import { BANTER_EVENT_KINDS, BANTER_LINES } from '../src/table/banter';
import type { BotStyle } from '../src/table/session';
import { expectNoSeriousAxeViolations } from './support/axe';
import { axeWithPausedClock, installPausedClock, runUntil } from './support/paused-clock';
import {
  buildTableScenes,
  openTableScene,
  stubReplayWords,
  type TableScene,
} from './support/table-harness-bundle';
import { box, checkOrCall, enabledActions, header, yourActions } from './support/table-locators';

// TASK-4.2: bot speech bubbles at 1280 x 720, in scripted scenes (layout) and in a live game (timing).

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003 (the same deck every hand). */
const WORDS = [0x9e3779b9, 1, 2, 3];

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const intersects = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 1 &&
  inner.y >= outer.y - 1 &&
  inner.x + inner.width <= outer.x + outer.width + 1 &&
  inner.y + inner.height <= outer.y + outer.height + 1;

/** Forced wide fonts stand in for Linux's wider system fonts (e2e/crowded-result.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

const bubbles = (page: Page) => page.locator('.banter-bubble');

let scenes: string;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
});

test.describe('banter layout', () => {
  test.beforeAll(async () => {
    scenes = await buildTableScenes();
  });

  test("bubbles at every bot seat stay clear of the action bar and the user's cards at 2 to 10 seats", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    for (const [font, css] of FONTS) {
      for (let players = 2; players <= 10; players++) {
        const label = `${font} font, ${players} seats`;
        await openTableScene(page, scenes, `banter-${players}` as TableScene);
        if (css !== null) await page.addStyleTag({ content: css });
        await page.evaluate(async () => {
          await document.fonts.ready;
        });
        await expect(bubbles(page), label).toHaveCount(players - 1);
        const avoid = [
          await box(yourActions(page)),
          await box(page.locator('.action-row')),
          await box(page.getByRole('group', { name: 'Your cards' })),
        ];
        const ring = await box(page.locator('.table-ring'));
        for (const bubble of await bubbles(page).all()) {
          const name = `${label}: seat ${await bubble.getAttribute('data-banter-seat')}`;
          const rect = await box(bubble);
          for (const other of avoid) expect(intersects(rect, other), `${name} clear`).toBe(false);
          expect(inside(rect, ring), `${name} inside the ring`).toBe(true);
        }
        const scroll = await page.evaluate(() => ({
          x: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          y: document.documentElement.scrollHeight - document.documentElement.clientHeight,
        }));
        expect(scroll, `${label}: no page scroll`).toEqual({ x: 0, y: 0 });
        if (css === null) await expectNoSeriousAxeViolations(page);
      }
    }
  });
});

test('a live game shows a style line in a bubble that goes after 1.5 seconds at Rapid', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.addInitScript(stubReplayWords, WORDS);
  await installPausedClock(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  const dealNext = page.getByRole('button', { name: 'Deal next hand' });
  await runUntil(
    page,
    async () => {
      if ((await bubbles(page).count()) > 0) return true;
      if ((await enabledActions(page).count()) > 0) await checkOrCall(page);
      else if ((await dealNext.count()) > 0) await dealNext.click();
      return null;
    },
    { maxRealMs: 90_000, label: 'no bubble' },
  );
  const handNumber = Number(/Hand #(\d+)/.exec((await header(page).textContent()) ?? '')?.[1]);
  expect(handNumber).toBeLessThanOrEqual(30);

  const bubble = bubbles(page).first();
  const seat = (await bubble.getAttribute('data-banter-seat')) as string;
  const text = (await bubble.textContent()) as string;
  const style = (await page
    .locator(`li[data-seat="${seat}"] [data-part="style"]`)
    .textContent()) as BotStyle;
  const lines = BANTER_EVENT_KINDS.flatMap((kind) => BANTER_LINES[style][kind]);
  expect(lines).toContain(text);
  await axeWithPausedClock(page);

  const same = page.locator(`.banter-bubble[data-banter-seat="${seat}"]`, { hasText: text });
  await page.clock.runFor(1400);
  await expect(same).toBeVisible();
  await page.clock.runFor(200);
  await expect(same).toHaveCount(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
