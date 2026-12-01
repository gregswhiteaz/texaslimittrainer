import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './support/axe';
import { axeWithPausedClock, installPausedClock, runUntilMyTurn } from './support/paused-clock';
import {
  buildTableScenes,
  openTableScene,
  stubReplayWords,
  type TableScene,
} from './support/table-harness-bundle';
import {
  box,
  checkOrCall,
  clickAction,
  nextTurnPaused,
  seatItems,
  yourActions,
} from './support/table-locators';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words, as in branded-table.spec.ts. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const VIEWPORT: Rect = { x: 0, y: 0, width: 1280, height: 720 };

const intersects = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 0.5 &&
  inner.y >= outer.y - 0.5 &&
  inner.x + inner.width <= outer.x + outer.width + 0.5 &&
  inner.y + inner.height <= outer.y + outer.height + 0.5;

const centre = (r: Rect): { x: number; y: number } => ({
  x: r.x + r.width / 2,
  y: r.y + r.height / 2,
});

const distance = (a: Rect, b: Rect): number => {
  const p = centre(a);
  const q = centre(b);
  return Math.hypot(p.x - q.x, p.y - q.y);
};

/** Forced wide fonts stand in for Linux's wider system fonts (copied from crowded-result.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
  ['mono', '* { font-family: "Courier New", "DejaVu Sans Mono", monospace !important; }'],
];

const seat = (page: Page, n: number | string) => page.locator(`li[data-seat="${n}"]`);
const feltBox = (page: Page) => box(page.locator('.table-felt'));

let scenes: string;
test.beforeAll(async () => {
  scenes = await buildTableScenes();
});

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
});

/** `/` → New game → Start game under a paused clock, up to the user's first decision. */
async function openLiveTable(page: Page): Promise<void> {
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await page.getByRole('button', { name: /^New game/ }).click();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  expect(await nextTurnPaused(page)).toBe('user');
}

async function openInFont(page: Page, scene: TableScene, css: string | null): Promise<void> {
  await openTableScene(page, scenes, scene);
  if (css !== null) await page.addStyleTag({ content: css });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

/** Each seat's street text amount ("$4" from "This street $4") and its bet marker amounts. */
async function seatBets(
  page: Page,
): Promise<{ seat: string; street: string | null; bets: string[] }[]> {
  return seatItems(page).evaluateAll((lis) =>
    lis.map((li) => ({
      seat: li.getAttribute('data-seat') ?? '',
      street:
        li.querySelector('[data-part="street"]')?.textContent?.replace(/^This street /, '') ?? null,
      bets: [...li.querySelectorAll('[data-part="bet"] [data-part="chip-amount"]')].map(
        (span) => span.textContent ?? '',
      ),
    })),
  );
}

/** Visible, at least 10 x 8 px and wholly inside the viewport. */
async function expectReadable(amount: Locator, label: string): Promise<void> {
  await expect(amount, label).toBeVisible();
  const rect = await box(amount);
  expect(rect.width, `${label}: width`).toBeGreaterThanOrEqual(10);
  expect(rect.height, `${label}: height`).toBeGreaterThanOrEqual(8);
  expect(inside(rect, VIEWPORT), `${label}: in the viewport`).toBe(true);
}

test('live hand: chips in front of each seat show its street amount at every decision', async ({
  page,
}) => {
  await openLiveTable(page);
  let decisions = 0;
  for (;;) {
    const seats = await seatBets(page);
    expect(seats).toHaveLength(6);
    for (const { seat: n, street, bets } of seats) {
      expect(bets, `decision ${decisions} seat ${n}`).toEqual(street === null ? [] : [street]);
    }
    decisions += 1;
    await checkOrCall(page);
    if ((await nextTurnPaused(page)) === 'done') break;
  }
  expect(decisions).toBeGreaterThan(0);
  await expect(page.locator('[data-part="bet"]')).toHaveCount(0);
});

test("the blinds' chips sit in front of their seats", async ({ page }) => {
  await openLiveTable(page);
  const felt = await feltBox(page);
  for (const [line, amount] of [
    ['Small blind $2', '$2'],
    ['Big blind $4', '$4'],
  ] as const) {
    const blind = seatItems(page).filter({
      has: page.locator('[data-part="action"]', { hasText: line }),
    });
    await expect(blind, line).toHaveCount(1);
    const marker = blind.locator('[data-part="bet"]');
    await expect(marker).toBeVisible();
    await expect(marker.locator('[data-part="chip-amount"]')).toHaveText(amount);
    expect(await marker.locator('.chip').count()).toBeGreaterThanOrEqual(1);
    const seatBox = await box(blind);
    const markerBox = await box(marker);
    expect(intersects(markerBox, seatBox), `${line}: off the seat`).toBe(false);
    expect(distance(markerBox, felt), `${line}: toward the felt`).toBeLessThan(
      distance(seatBox, felt),
    );
  }
});

test("won chips show at each winner's seat", async ({ page }) => {
  await openTableScene(page, scenes, 'kings-showdown');
  const won = page.locator('[data-part="won"]');
  await expect(won).toHaveCount(1);
  await expect(seat(page, 2).locator('[data-part="won"]')).toBeVisible();
  await expect(seat(page, 2).locator('[data-part="won"] [data-part="chip-amount"]')).toHaveText(
    '$122',
  );
  await expect(page.locator('.table-felt .chip')).toHaveCount(0);
  await expect(page.locator('[data-part="bet"]')).toHaveCount(0);

  await openTableScene(page, scenes, 'side-pot-showdown');
  await expect(won).toHaveCount(2);
  for (const [n, amount] of [
    [5, '$60'],
    [2, '$80'],
  ] as const) {
    await expect(seat(page, n).locator('[data-part="won"]')).toBeVisible();
    await expect(seat(page, n).locator('[data-part="won"] [data-part="chip-amount"]')).toHaveText(
      amount,
    );
  }
});

test('the street amount shows once, beside the chips', async ({ page }) => {
  await openTableScene(page, scenes, 'preflop-raise');
  const streets = page.locator('[data-part="street"]');
  expect(await streets.count()).toBeGreaterThan(0);
  for (const li of await seatItems(page).all()) {
    const street = li.locator('[data-part="street"]');
    if ((await street.count()) === 0) continue;
    const n = await li.getAttribute('data-seat');
    const rect = await box(street);
    expect(rect.width, `seat ${n} street width`).toBeLessThanOrEqual(1);
    expect(rect.height, `seat ${n} street height`).toBeLessThanOrEqual(1);
    const amount = (await street.textContent())?.replace(/^This street /, '');
    const chipAmount = li.locator('[data-part="bet"] [data-part="chip-amount"]');
    await expect(chipAmount).toHaveText(amount ?? '');
    await expectReadable(chipAmount, `seat ${n}`);
  }

  await openTableScene(page, scenes, 'big-blind-999');
  const big = seatItems(page).filter({ has: page.getByText('This street $999', { exact: true }) });
  await expect(big).toHaveCount(1);
  const bigAmount = big.locator('[data-part="bet"] [data-part="chip-amount"]');
  await expect(bigAmount).toHaveText('$999');
  await expectReadable(bigAmount, 'big-blind-999');

  await openLiveTable(page);
  await runUntilMyTurn(page);
  await expect(yourActions(page).getByRole('button', { name: 'Call $4' })).toBeEnabled();
  await clickAction(page, 'Call $4');
  const mine = seat(page, 5).locator('[data-part="bet"] [data-part="chip-amount"]');
  await expect(mine).toHaveText('$4');
  await expectReadable(mine, 'live seat 5');
});

interface Layout {
  markers: { kind: string; seat: string; rect: Rect }[];
  seats: { seat: string; rect: Rect }[];
  obstacles: { name: string; rect: Rect }[];
  ring: Rect;
  felt: Rect;
  overflow: number;
}

/** Every marker, seat and part a marker must keep clear of, as client rects. */
function layout(page: Page): Promise<Layout> {
  return page.evaluate(() => {
    const rect = (el: Element): Rect => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    };
    const all = (selector: string, name: string) =>
      [...document.querySelectorAll(selector)].map((el) => ({ name, rect: rect(el) }));
    return {
      markers: [...document.querySelectorAll('.seat-chips')].map((el) => ({
        kind: el.getAttribute('data-part') ?? '',
        seat: el.closest('li[data-seat]')?.getAttribute('data-seat') ?? '',
        rect: rect(el),
      })),
      seats: [...document.querySelectorAll('ul[aria-label="Seats"] > li[data-seat]')].map((el) => ({
        seat: el.getAttribute('data-seat') ?? '',
        rect: rect(el),
      })),
      obstacles: [
        ...all('[role="group"][aria-label="Board"]', 'board'),
        ...all('.table-felt > .table-pot, .table-felt > .table-pots', 'pot line'),
        ...all('[data-part="to-act"]', 'to act'),
        ...all('[data-part="dealer"]', 'dealer'),
        ...all('[role="status"]', 'result'),
        ...all('.table-header', 'header'),
      ],
      ring: rect(document.querySelector('.table-ring') as Element),
      felt: rect(document.querySelector('.table-felt') as Element),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
}

function expectBetsClear(view: Layout, label: string): void {
  const bets = view.markers.filter((m) => m.kind === 'bet');
  expect(bets.length, `${label}: bets`).toBeGreaterThan(0);
  for (const bet of bets) {
    const name = `${label}: seat ${bet.seat} bet`;
    expect(inside(bet.rect, view.ring), `${name} inside the ring`).toBe(true);
    for (const s of view.seats) {
      expect(intersects(bet.rect, s.rect), `${name} clear of seat ${s.seat}`).toBe(false);
    }
    for (const o of view.obstacles) {
      expect(intersects(bet.rect, o.rect), `${name} clear of the ${o.name}`).toBe(false);
    }
    for (const other of view.markers) {
      if (other === bet) continue;
      expect(intersects(bet.rect, other.rect), `${name} clear of seat ${other.seat}'s chips`).toBe(
        false,
      );
    }
    const own = view.seats.find((s) => s.seat === bet.seat)?.rect as Rect;
    expect(distance(bet.rect, view.felt), `${name} toward the felt`).toBeLessThan(
      distance(own, view.felt),
    );
  }
  expect(view.overflow, `${label}: no horizontal scroll`).toBeLessThanOrEqual(0);
}

function expectWonClear(view: Layout, label: string): void {
  const won = view.markers.filter((m) => m.kind === 'won');
  expect(won.length, `${label}: won`).toBeGreaterThan(0);
  for (const marker of won) {
    const name = `${label}: seat ${marker.seat} won`;
    for (const s of view.seats) {
      if (s.seat === marker.seat) continue;
      expect(intersects(marker.rect, s.rect), `${name} clear of seat ${s.seat}`).toBe(false);
    }
    for (const o of view.obstacles) {
      expect(intersects(marker.rect, o.rect), `${name} clear of the ${o.name}`).toBe(false);
    }
    for (const other of view.markers) {
      if (other === marker) continue;
      expect(
        intersects(marker.rect, other.rect),
        `${name} clear of seat ${other.seat}'s chips`,
      ).toBe(false);
    }
    expect(inside(marker.rect, VIEWPORT), `${name} in the viewport`).toBe(true);
  }
  expect(view.overflow, `${label}: no horizontal scroll`).toBeLessThanOrEqual(0);
}

test('chips stay clear of seats, board, pot and result at 6 and 10 seats', async ({ page }) => {
  for (const [font, css] of FONTS) {
    for (const scene of ['preflop-raise', 'six-seat-bets', 'ten-seat-bets'] as const) {
      await openInFont(page, scene, css);
      expectBetsClear(await layout(page), `${scene} (${font})`);
    }
    for (const scene of [
      'kings-showdown',
      'side-pot-showdown',
      'split-side-pot',
      'ten-seat-review',
      'ten-seat-side-pot',
      'ten-seat-nine-rows',
    ] as const) {
      await openInFont(page, scene, css);
      expectWonClear(await layout(page), `${scene} (${font})`);
    }
  }
});

test('the table with chips in front of seats is axe clean and makes no outside requests', async ({
  page,
}) => {
  // The scene first: the live table's paused clock would stall axe on a later page.
  await openTableScene(page, scenes, 'kings-showdown');
  await expect(page.locator('[data-part="won"]')).toHaveCount(1);
  await expectNoSeriousAxeViolations(page);

  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await openLiveTable(page);
  expect(await page.locator('[data-part="bet"]').count()).toBeGreaterThan(0);
  await axeWithPausedClock(page);
  await expect(page.locator('li[data-user]').getByRole('img')).toHaveCount(2);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
