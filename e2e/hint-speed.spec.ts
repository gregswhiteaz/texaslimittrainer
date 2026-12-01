import { expect, test, type Page } from '@playwright/test';
import { BOT_SPEED_SAMPLES, cellQuotas, p95 } from '../tests/support/bot-speed';
import { blockingTasks, hintLimitMs, hintReport, slowHints } from '../tests/support/hint-speed';
import {
  buildHintSpeedHarness,
  openHintSpeedHarness,
  type HintSpeedSample,
} from './support/table-harness-bundle';

// REQ-055.1 / REQ-055.6 (TASK-8.3): Hint click to painted card, through the real Table and advice worker.
const ORIGIN = 'http://localhost:4173';
const SIZE_HAND_CAP = 80;
const RIVER_HAND_CAP = 60;
const MULTIWAY_WINDOWS = 3;

let bundle: Promise<string> | null = null;
/** The hint timing harness, built once per Playwright worker. */
function hintBundle(): Promise<string> {
  bundle ??= buildHintSpeedHarness();
  return bundle;
}

const tableSection = (page: Page) => page.getByRole('region', { name: 'Table' });
const yourActions = (page: Page) => page.getByRole('group', { name: 'Your actions' });

async function actionCount(page: Page): Promise<number> {
  return Number(await tableSection(page).getAttribute('data-action-count'));
}

interface Turn {
  street: string;
  actionCount: number;
  /** The timed sample and the card's opponent range lines, when Hint was clicked. */
  hint: { sample: HintSpeedSample; opponents: number } | null;
}

/**
 * Waits for the user's turn or the bust dialog. Rebuys on a bust (A-6); otherwise clicks Hint when
 * wantHint(street), waits for the painted ready card, then checks, else calls, else takes the first action.
 */
async function playTurn(
  page: Page,
  wantHint: (street: string) => boolean,
): Promise<Turn | 'rebuy'> {
  await page
    .locator('[aria-label="Your actions"] button:not(:disabled), button.bust-rebuy')
    .first()
    .waitFor();
  const rebuy = page.getByRole('button', { name: 'Rebuy', exact: true });
  if (await rebuy.isVisible()) {
    await rebuy.click();
    return 'rebuy';
  }
  const street = (await tableSection(page).getAttribute('data-street')) ?? '';
  const before = await actionCount(page);
  let hint: Turn['hint'] = null;
  if (wantHint(street)) {
    await page.locator('button.hint-toggle').click();
    await expect(page.locator('[data-part="hint-action"]')).toHaveText(/^Recommended: \S/);
    await page.waitForFunction(
      () => (window.__tlhHintSpeed.hints.at(-1)?.paintedAt ?? null) !== null,
    );
    const sample = await page.evaluate(() => window.__tlhHintSpeed.hints.at(-1) as HintSpeedSample);
    const opponents = await page.locator('#hint-card ul[aria-label="Opponent ranges"] li').count();
    hint = { sample, opponents };
  }
  const check = yourActions(page).getByRole('button', { name: 'Check', exact: true });
  const call = yourActions(page).getByRole('button', { name: /^Call\b/ });
  const action = (await check.count()) > 0 ? check : (await call.count()) > 0 ? call : null;
  await (action ?? yourActions(page).getByRole('button').first()).click();
  await expect.poll(() => actionCount(page)).not.toBe(before);
  return { street, actionCount: before, hint };
}

/** Counts hands from the user's turns: a preflop turn after a later street, or not after this hand's last. */
function handCounter(): (turn: Turn) => number {
  let hands = 0;
  let last: Turn | null = null;
  return (turn) => {
    if (
      turn.street === 'preflop' &&
      (last === null || last.street !== 'preflop' || turn.actionCount <= last.actionCount)
    ) {
      hands += 1;
    }
    last = turn;
    return hands;
  };
}

test('the hint card shows within 1.0 s at the 95th percentile over 200 hints', async ({
  context,
  browserName,
}) => {
  test.skip(process.env.TLH_SLOW_TESTS !== '1', 'timing check: run npm run e2e:slow');
  test.skip(browserName !== 'chromium', 'timing measured in Chromium (A-1)');
  test.setTimeout(600_000);
  const limit = hintLimitMs(process.env);
  const code = await hintBundle();

  const samples: HintSpeedSample[] = [];
  const requests: string[] = [];
  const sizes = [...new Set(cellQuotas().map((c) => c.size))];
  for (const size of sizes) {
    const quotas = cellQuotas().filter((c) => c.size === size);
    const counts = new Map<string, number>(quotas.map((c) => [c.street, 0]));
    const short = () => quotas.filter((c) => (counts.get(c.street) ?? 0) < c.quota);
    const page = await context.newPage();
    page.on('request', (request) => requests.push(request.url()));
    await openHintSpeedHarness(page, code, size);
    const countHand = handCounter();
    while (short().length > 0) {
      const turn = await playTurn(page, (street) => short().some((c) => c.street === street));
      if (turn === 'rebuy') continue;
      if (countHand(turn) > SIZE_HAND_CAP) {
        const cell = short()[0] as (typeof quotas)[number];
        throw new Error(
          `${size} players: only ${counts.get(cell.street)} of ${cell.quota} ${cell.street} hints after ${SIZE_HAND_CAP} hands`,
        );
      }
      if (turn.hint !== null) {
        counts.set(turn.street, (counts.get(turn.street) ?? 0) + 1);
        samples.push(turn.hint.sample);
      }
    }
    await page.close();
  }

  expect(samples).toHaveLength(BOT_SPEED_SAMPLES);
  for (const { size, street, quota } of cellQuotas()) {
    const inCell = samples.filter((s) => s.players === size && s.street === street);
    expect(inCell, `${size}/${street} hints`).toHaveLength(quota);
  }
  for (const s of samples) expect(s.paintedAt).not.toBeNull();
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(ORIGIN);

  const time = (s: HintSpeedSample) => (s.paintedAt as number) - s.clickAt;
  const times = samples.map(time);
  console.log(hintReport(times, limit));
  for (const size of sizes) {
    const sized = samples.filter((s) => s.players === size).map(time);
    console.log(`${size} players: p95 ${p95(sized).toFixed(2)} ms over ${sized.length} hints`);
  }
  const failures = slowHints(times, limit);
  if (failures.length > 0) console.log(failures.join('\n'));
  expect(failures).toEqual([]);
});

test('no main-thread task over 100 ms while a multiway river hint is computed', async ({
  page,
  browserName,
}) => {
  test.skip(process.env.TLH_SLOW_TESTS !== '1', 'timing check: run npm run e2e:slow');
  test.skip(browserName !== 'chromium', 'timing measured in Chromium (A-1)');
  test.setTimeout(300_000);
  await openHintSpeedHarness(page, await hintBundle(), 10);
  expect(await page.evaluate(() => PerformanceObserver.supportedEntryTypes)).toContain('longtask');

  const windows: { start: number; end: number }[] = [];
  const countHand = handCounter();
  while (windows.length < MULTIWAY_WINDOWS) {
    const turn = await playTurn(page, (street) => street === 'river');
    if (turn === 'rebuy') continue;
    if (countHand(turn) > RIVER_HAND_CAP) {
      throw new Error(`only ${windows.length} multiway river hints after ${RIVER_HAND_CAP} hands`);
    }
    if (turn.hint !== null && turn.hint.opponents >= 2) {
      windows.push({ start: turn.hint.sample.clickAt, end: turn.hint.sample.paintedAt as number });
    }
  }
  const longTasks = await page.evaluate(() => window.__tlhHintSpeed.longTasks);
  expect(blockingTasks(longTasks, windows)).toEqual([]);

  // Sanity: the observer is live, so a 200 ms busy loop is recorded. It runs in a page task, since
  // a script evaluated through the DevTools protocol is not reported as a long task.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        setTimeout(() => {
          const start = performance.now();
          while (performance.now() - start < 200) {
            /* spin */
          }
          resolve();
        }, 0),
      ),
  );
  await expect
    .poll(() =>
      page.evaluate(() => Math.max(0, ...window.__tlhHintSpeed.longTasks.map((t) => t.duration))),
    )
    .toBeGreaterThanOrEqual(150);
});
