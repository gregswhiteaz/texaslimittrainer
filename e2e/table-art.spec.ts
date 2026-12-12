import { expect, test, type Page } from '@playwright/test';
import { BRAND } from '../src/ui/theme';
import { channelStats, clipPixels } from './support/pixels';
import { axeWithPausedClock, installPausedClock } from './support/paused-clock';
import { buildTableScenes, openTableScene, stubReplayWords } from './support/table-harness-bundle';
import { box, nextTurnPaused } from './support/table-locators';

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words, as in branded-table.spec.ts. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const FELT: [number, number, number] = [47, 107, 79];
const RAIL: [number, number, number] = [36, 84, 62];
const CHIP_RGB = ['rgb(215, 38, 46)', 'rgb(31, 58, 110)', 'rgb(201, 206, 214)'];
const ART = '.table-felt, .chip, .chip-stack, [data-part="dealer"]';

const hex = (colour: string): [number, number, number] =>
  [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)) as [number, number, number];

const rgbOf = (css: string): [number, number, number] => {
  const parts = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(css);
  if (parts === null) throw new Error(`Not an rgb() colour: ${css}`);
  return [Number(parts[1]), Number(parts[2]), Number(parts[3])];
};

/** WCAG 2.x relative luminance. */
const luminance = (rgb: readonly number[]): number => {
  const [r = 0, g = 0, b = 0] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** `/` → New game → Start game under a paused clock, up to the user's first decision. */
async function openLiveTable(page: Page): Promise<void> {
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await page.getByRole('button', { name: /^New game/ }).click();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  expect(await nextTurnPaused(page)).toBe('user');
}

/** A-4: 200 x 100 CSS px at the felt's centre with only the felt's own paint showing. */
async function feltSample(page: Page): Promise<number[]> {
  await openLiveTable(page);
  await page.addStyleTag({
    content: '.table-felt > *, .table-seats { visibility: hidden !important; }',
  });
  const felt = await box(page.locator('.table-felt'));
  const clip = {
    x: Math.round(felt.x + felt.width / 2 - 100),
    y: Math.round(felt.y + felt.height / 2 - 50),
    width: 200,
    height: 100,
  };
  const pixels = await clipPixels(page, clip);
  expect(pixels).toHaveLength(200 * 100 * 4);
  return pixels;
}

test('the felt sample averages #2F6B4F', async ({ page }) => {
  expect(hex(BRAND.felt)).toEqual(FELT);
  const stats = channelStats(await feltSample(page), FELT);
  stats.forEach(({ mean }, c) => {
    expect(Math.abs(mean - (FELT[c] ?? 0)), `channel ${c} mean ${mean}`).toBeLessThanOrEqual(6);
  });
});

test('the felt sample has a subtle texture', async ({ page }) => {
  const stats = channelStats(await feltSample(page), FELT);
  stats.forEach(({ sd, maxDiff }, c) => {
    expect(sd, `channel ${c} SD`).toBeGreaterThanOrEqual(1);
    expect(sd, `channel ${c} SD`).toBeLessThanOrEqual(8);
    expect(maxDiff, `channel ${c} max deviation`).toBeLessThanOrEqual(24);
  });
});

test('the rail is #24543E and darker than the felt', async ({ page }) => {
  expect(hex(BRAND.rail)).toEqual(RAIL);
  await openLiveTable(page);
  const felt = page.locator('.table-felt');
  const colours = await felt.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      borders: [s.borderTopColor, s.borderRightColor, s.borderBottomColor, s.borderLeftColor],
      background: s.backgroundColor,
    };
  });
  expect(colours.borders).toEqual(Array(4).fill('rgb(36, 84, 62)'));

  // The top-centre seat box overlaps the rail there; hide the seats so only the rail's paint is sampled.
  await page.addStyleTag({ content: '.table-seats { visibility: hidden !important; }' });
  const rect = await box(felt);
  const pixels = await clipPixels(page, {
    x: Math.round(rect.x + rect.width / 2 - 2),
    y: Math.round(rect.y + 5),
    width: 4,
    height: 4,
  });
  expect(pixels).toHaveLength(4 * 4 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    RAIL.forEach((base, c) => {
      expect(
        Math.abs((pixels[i + c] ?? 0) - base),
        `rail pixel ${i / 4} channel ${c}`,
      ).toBeLessThanOrEqual(2);
    });
  }

  const rail = luminance(RAIL);
  expect(rail).toBeLessThanOrEqual(0.08);
  expect(rail).toBeLessThan(luminance(rgbOf(colours.background)));
});

test('every chip at the table is red, navy or silver and all three appear', async ({ page }) => {
  const scenes = await buildTableScenes();
  await openTableScene(page, scenes, 'preflop-raise');
  const chips = await page.locator('.chip').evaluateAll((els) =>
    els.map((el) => {
      const s = getComputedStyle(el);
      return { fill: s.backgroundColor, edge: s.borderTopColor };
    }),
  );
  expect(chips.length).toBeGreaterThan(0);
  for (const { fill, edge } of chips) {
    expect(CHIP_RGB).toContain(fill);
    expect(CHIP_RGB).toContain(edge);
  }
  expect([...new Set(chips.map((chip) => chip.fill))].sort()).toEqual([...CHIP_RGB].sort());
});

test('felt, rail, chips and dealer button are drawn in code and load no image', async ({
  page,
}) => {
  const requests: { url: string; type: string }[] = [];
  page.on('request', (request) =>
    requests.push({ url: request.url(), type: request.resourceType() }),
  );
  await openLiveTable(page);

  const art = await page.locator(ART).evaluateAll((roots) =>
    roots.map((root) => {
      const nodes = [root, ...root.querySelectorAll('*')];
      const urls = nodes.flatMap((node) =>
        [null, '::before', '::after'].flatMap((pseudo) => {
          const s = getComputedStyle(node, pseudo);
          return [
            s.backgroundImage,
            s.borderImageSource,
            s.maskImage,
            s.listStyleImage,
            s.content,
          ].filter((value) => value.includes('url('));
        }),
      );
      return {
        part: root.className || root.getAttribute('data-part'),
        urls,
        media: root.querySelectorAll('img, image, picture, object, embed, iframe').length,
      };
    }),
  );
  for (const { part, urls, media } of art) {
    expect(urls, `${part}: url() in its styles`).toEqual([]);
    expect(media, `${part}: image elements`).toBe(0);
  }
  await expect(page.locator('[data-part="dealer"] svg')).toHaveCount(1);
  expect(await page.locator('.chip').count()).toBeGreaterThan(0);

  const cardBacks = await page.locator('svg[data-card="back"]').evaluateAll((roots) =>
    roots.map((root) => ({
      media: root.querySelectorAll('img, image, picture, object, embed, iframe').length,
      urls: [root, ...root.querySelectorAll('*')].filter((node) =>
        (node.getAttribute('style') ?? '').includes('url('),
      ).length,
    })),
  );
  expect(cardBacks.length).toBeGreaterThan(0);
  for (const { media, urls } of cardBacks) {
    expect(media, 'card back: image elements').toBe(0);
    expect(urls, 'card back: url() in its styles').toBe(0);
  }

  const images = requests.filter((r) => r.type === 'image').map((r) => new URL(r.url).pathname);
  for (const path of images) expect(path).toMatch(/^\/assets\/tlh-logo-[\w-]+\.jpg$/);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((r) => new URL(r.url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('the dealer button is drawn in SVG and named Dealer button', async ({ page }) => {
  await openLiveTable(page);
  const dealer = page.locator('[data-part="dealer"]');
  await expect(dealer).toHaveCount(1);
  await expect(dealer.locator('svg[aria-hidden="true"]')).toHaveCount(1);
  await expect(dealer.locator('.visually-hidden')).toHaveText('Dealer button');
  await expect(dealer).toContainText('Dealer button');
});

test('the table with drawn art has no serious axe violations', async ({ page }) => {
  await openLiveTable(page);
  await expect(page.locator('[data-part="dealer"] svg')).toHaveCount(1);
  expect(await page.locator('.chip').count()).toBeGreaterThan(0);

  const cardBacks = await page.locator('svg[data-card="back"]').evaluateAll((roots) =>
    roots.map((root) => ({
      media: root.querySelectorAll('img, image, picture, object, embed, iframe').length,
      urls: [root, ...root.querySelectorAll('*')].filter((node) =>
        (node.getAttribute('style') ?? '').includes('url('),
      ).length,
    })),
  );
  expect(cardBacks.length).toBeGreaterThan(0);
  for (const { media, urls } of cardBacks) {
    expect(media, 'card back: image elements').toBe(0);
    expect(urls, 'card back: url() in its styles').toBe(0);
  }
  await axeWithPausedClock(page);
  await expect(page.locator('li[data-user]').getByRole('img')).toHaveCount(2);
});
