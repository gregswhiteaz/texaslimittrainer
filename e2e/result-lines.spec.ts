import { expect, test, type Page } from '@playwright/test';
import { buildTableScenes, openTableScene, type TableScene } from './support/table-harness-bundle';
import { box, seatItems } from './support/table-locators';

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

const WINDOW: Rect = { x: 0, y: 0, width: 1280, height: 720 };

/** Forced wide fonts stand in for Linux's wider system fonts (A-2). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
  ['mono', '* { font-family: "Courier New", "DejaVu Sans Mono", monospace !important; }'],
];

/** The A-1 worst-case strings. */
const LONGEST = {
  winner: 'Quin wins $15,000',
  shown: 'Quin shows',
  handName: 'Full house, sevens over threes',
};

const status = (page: Page) => page.getByRole('status');
const board = (page: Page) => page.getByRole('group', { name: 'Board' });
const potLine = (page: Page) => page.locator('.table-felt').locator('.table-pot, .table-pots');
const dealNext = (page: Page) => page.getByRole('button', { name: 'Deal next hand' });

let scenes: string;
test.beforeAll(async () => {
  scenes = await buildTableScenes();
});

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
});

async function openInFont(page: Page, scene: TableScene, css: string | null): Promise<void> {
  await openTableScene(page, scenes, scene);
  if (css !== null) await page.addStyleTag({ content: css });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

/** Line count and fit of each Winners / Shown hands span, read in the page. */
function resultLines(page: Page) {
  return status(page).evaluate((band) => {
    const style = getComputedStyle(band);
    const outer = band.getBoundingClientRect();
    const content = {
      left: outer.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft),
      top: outer.top + parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop),
      right: outer.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight),
      bottom: outer.bottom - parseFloat(style.borderBottomWidth) - parseFloat(style.paddingBottom),
    };
    const lists = "ul[aria-label='Winners'], ul[aria-label='Shown hands']";
    const parts = [...band.querySelectorAll<HTMLElement>(`:is(${lists}) > li > [data-part]`)].map(
      (span) => {
        const range = document.createRange();
        range.selectNodeContents(span);
        const tops = new Set(
          [...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)),
        );
        const r = span.getBoundingClientRect();
        return {
          text: span.textContent,
          lines: tops.size,
          inside:
            r.left >= content.left - 0.5 &&
            r.top >= content.top - 0.5 &&
            r.right <= content.right + 0.5 &&
            r.bottom <= content.bottom + 0.5,
        };
      },
    );
    const overflowing = [...band.querySelectorAll<HTMLElement>(`:is(${lists}) > li`)]
      .filter((li) => li.scrollWidth > li.clientWidth)
      .map((li) => li.textContent);
    return { width: outer.width, parts, overflowing };
  });
}

async function expectOneLineEach(page: Page, label: string): Promise<void> {
  const result = await resultLines(page);
  expect(result.parts.length, `${label}: parts`).toBeGreaterThan(0);
  for (const part of result.parts) {
    expect(part.lines, `${label}: "${part.text}" lines`).toBe(1);
    expect(part.inside, `${label}: "${part.text}" inside the band`).toBe(true);
  }
  expect(result.overflowing, `${label}: overflowing items`).toEqual([]);
  expect(result.width, `${label}: band width`).toBeLessThanOrEqual(412.5);
}

async function expectClearOnFelt(page: Page, label: string): Promise<void> {
  const band = await box(status(page));
  expect(inside(band, await box(page.locator('.table-felt'))), `${label}: on the felt`).toBe(true);
  for (const seat of await seatItems(page).all()) {
    const name = `${label}: seat ${await seat.getAttribute('data-seat')}`;
    expect(intersects(await box(seat), band), `${name} clear of the result`).toBe(false);
  }
  for (const [name, part] of [
    ['Board', board(page)],
    ['pot line', potLine(page)],
  ] as const) {
    expect(intersects(await box(part), band), `${label}: ${name} clear of the result`).toBe(false);
  }
}

test('each hand name and win line in a showdown result sits on one line', async ({ page }) => {
  for (const scene of ['shown-hands', 'ten-seat-review', 'side-pot-held'] as const) {
    for (const [font, css] of FONTS) {
      await openInFont(page, scene, css);
      await expectOneLineEach(page, `${scene} (${font})`);
      if (scene === 'shown-hands') {
        await expect(
          status(page)
            .getByRole('list', { name: 'Winners', exact: true })
            .locator(':scope > li > [data-part]'),
        ).toHaveText(['Ben wins $16', 'Pair of kings']);
      }
    }
  }
});

test('the longest win line and hand name still fit on one line', async ({ page }) => {
  for (const scene of ['shown-hands', 'side-pot-held'] as const) {
    for (const [font, css] of FONTS) {
      await openInFont(page, scene, css);
      await status(page).evaluate((band, longest) => {
        const set = (selector: string, text: string) => {
          for (const span of band.querySelectorAll(selector)) span.textContent = text;
        };
        set("ul[aria-label='Winners'] [data-part='winner']", longest.winner);
        set("ul[aria-label='Shown hands'] [data-part='shown']", longest.shown);
        set(
          ":is(ul[aria-label='Winners'], ul[aria-label='Shown hands']) [data-part='hand-name']",
          longest.handName,
        );
      }, LONGEST);
      const label = `${scene} longest (${font})`;
      await expectOneLineEach(page, label);
      await expectClearOnFelt(page, label);
    }
  }
});

test('a side-pot result with Deal next hand stays on the felt in every font', async ({ page }) => {
  const held: readonly (readonly [TableScene, number])[] = [
    ['side-pot-held', 1],
    ['split-side-pot-held', 0],
  ];
  for (const [scene, shown] of held) {
    for (const [font, css] of FONTS) {
      const label = `${scene} (${font})`;
      await openInFont(page, scene, css);
      await expect(status(page).getByRole('list', { name: 'Pot winners' })).toBeVisible();
      await expect(status(page).getByRole('list', { name: 'Winners', exact: true })).toBeVisible();
      await expect(status(page).getByRole('list', { name: 'Shown hands' })).toHaveCount(shown);
      await expectClearOnFelt(page, label);
      expect(inside(await box(dealNext(page)), WINDOW), `${label}: Deal next hand`).toBe(true);
      const size = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        height: document.documentElement.scrollHeight,
      }));
      expect(size.width, `${label}: scroll width`).toBeLessThanOrEqual(size.clientWidth);
      expect(size.height, `${label}: scroll height`).toBeLessThanOrEqual(720);
    }
  }
});
