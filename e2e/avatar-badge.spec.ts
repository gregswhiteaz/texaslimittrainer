import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { contrastRatio } from '../tests/support/contrast';
import { expectNoSeriousAxeViolations } from './support/axe';
import {
  buildTableScenes,
  openTableScene,
  stubReplayWords,
  type TableScene,
} from './support/table-harness-bundle';
import { box, expectSeatsFit, nextTurn, seatItems } from './support/table-locators';

// TASK-4.7: bot initials badges at 1280 x 720, in scripted scenes and in a live default game.

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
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
  inner.x >= outer.x - 0.5 &&
  inner.y >= outer.y - 0.5 &&
  inner.x + inner.width <= outer.x + outer.width + 0.5 &&
  inner.y + inner.height <= outer.y + outer.height + 0.5;

/** Forced wide fonts stand in for Linux's wider system fonts (e2e/banter.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

/** The seat parts a badge must not cover. */
const SEAT_PARTS = [
  '[data-part="name"]',
  '.seat-line',
  '[data-part="action"]',
  'svg[data-card="back"]',
  '[data-part="to-act"]',
  '[data-part="dealer"]',
  '.seat-chips',
];

const botSeats = (page: Page) => seatItems(page).and(page.locator(':not([data-user])'));

/** Each bot seat's number and size. */
const seatSizes = (page: Page) =>
  botSeats(page).evaluateAll((lis) =>
    lis.map((li) => {
      const r = li.getBoundingClientRect();
      return { seat: li.getAttribute('data-seat'), w: r.width, h: r.height };
    }),
  );

let scenes: string;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
});

test.describe('avatar badge scenes', () => {
  test.beforeAll(async () => {
    scenes = await buildTableScenes();
  });

  test('every bot badge at 2 to 10 seats has readable contrast and axe finds no colour-contrast violation', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const shown = new Set<number>();
    const list: TableScene[] = [
      ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `players-${n}` as TableScene),
      'seat-1',
    ];
    for (const scene of list) {
      await openTableScene(page, scenes, scene);
      const bots = await botSeats(page).all();
      expect(bots.length, scene).toBeGreaterThan(0);
      for (const seat of bots) {
        const number = Number(await seat.getAttribute('data-seat'));
        const label = `${scene}: seat ${number}`;
        const badge = seat.locator('[data-part="avatar"]');
        await expect(badge, label).toHaveCount(1);
        await expect(badge, label).toBeVisible();
        const name = (await seat.locator('[data-part="name"]').textContent()) ?? '';
        await expect(badge, label).toHaveText(Array.from(name).slice(0, 2).join(''));
        const colours = await badge.evaluate((el) => {
          const style = getComputedStyle(el);
          return { text: style.color, fill: style.backgroundColor };
        });
        expect(contrastRatio(colours.text, colours.fill), label).toBeGreaterThanOrEqual(4.5);
        shown.add(number);
      }
      await expect(page.locator('[data-user] [data-part="avatar"]'), scene).toHaveCount(0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.filter((v) => v.id === 'color-contrast').map((v) => v.nodes[0]?.target),
        scene,
      ).toEqual([]);
      await expectNoSeriousAxeViolations(page);
    }
    expect([...shown].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  test('badges sit inside their seats without moving or resizing them in default and wide fonts', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const list: readonly (readonly [TableScene, number])[] = [
      ['players-10', 10],
      ['players-6', 6],
      ['ten-seat-bets', 10],
    ];
    for (const [font, css] of FONTS) {
      for (const [scene, count] of list) {
        const label = `${font} font, ${scene}`;
        await openTableScene(page, scenes, scene);
        if (css !== null) await page.addStyleTag({ content: css });
        await page.evaluate(async () => {
          await document.fonts.ready;
        });
        await expectSeatsFit(page, count);
        const bots = await botSeats(page).all();
        expect(bots, label).toHaveLength(count - 1);
        for (const seat of bots) {
          const name = `${label}: seat ${await seat.getAttribute('data-seat')}`;
          const badge = await box(seat.locator('[data-part="avatar"]'));
          expect(inside(badge, await box(seat)), `${name} badge inside the seat`).toBe(true);
          expect(Math.abs(badge.height - 17), `${name} badge height`).toBeLessThanOrEqual(1);
          for (const selector of SEAT_PARTS) {
            for (const part of await seat.locator(selector).all()) {
              if (!(await part.isVisible())) continue;
              expect(intersects(badge, await box(part)), `${name} badge clear of ${selector}`).toBe(
                false,
              );
            }
          }
        }
        const withBadges = await seatSizes(page);
        await page.addStyleTag({ content: '.seat-avatar { display: none; }' });
        const without = await seatSizes(page);
        expect(without.map((s) => s.seat)).toEqual(withBadges.map((s) => s.seat));
        for (const [i, a] of withBadges.entries()) {
          const b = without[i] as { w: number; h: number };
          expect(Math.abs(a.w - b.w), `${label}: seat ${a.seat} width`).toBeLessThanOrEqual(0.5);
          expect(Math.abs(a.h - b.h), `${label}: seat ${a.seat} height`).toBeLessThanOrEqual(0.5);
        }
      }
    }
  });
});

test("a new default game shows each bot's initials badge with no outside requests", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  expect(await nextTurn(page)).toBe('user');

  const bots = await botSeats(page).all();
  expect(bots).toHaveLength(5);
  const initials: string[] = [];
  for (const seat of bots) {
    const name = (await seat.locator('[data-part="name"]').textContent()) ?? '';
    const badge = seat.locator('[data-part="avatar"]');
    await expect(badge).toHaveCount(1);
    await expect(badge).toBeVisible();
    await expect(badge).toHaveText(name.slice(0, 2));
    initials.push((await badge.textContent()) ?? '');
  }
  expect(initials.sort()).toEqual(['Av', 'Be', 'Ca', 'De', 'El']);
  await expect(page.locator('[data-user] [data-part="avatar"]')).toHaveCount(0);
  await expectNoSeriousAxeViolations(page);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
