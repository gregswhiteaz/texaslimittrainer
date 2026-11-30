import { expect, test } from '@playwright/test';
import type { StyleName } from '../src/bots/style';
import {
  BOT_SPEED_SAMPLES,
  BOT_SPEED_STYLES,
  cellQuotas,
  decisionLimitMs,
  slowStyles,
  styleReport,
} from '../tests/support/bot-speed';
import type { BotSpeedRun } from './support/bot-speed-harness';
import { buildBotSpeedHarness } from './support/table-harness-bundle';

// REQ-055.3 (TASK-6.13): bot decisions computed in Chromium, timed around the worker's request handler.
const PAGE =
  '<!doctype html><html lang="en"><head><title>Bot speed</title></head><body></body></html>';

test('each bot style decides within 100 ms at the 95th percentile', async ({
  context,
  browserName,
}) => {
  test.skip(process.env.TLH_SLOW_TESTS !== '1', 'timing check: run npm run e2e:slow');
  test.skip(browserName !== 'chromium', 'timing measured in Chromium (A-1)');
  test.setTimeout(120_000);
  const limit = decisionLimitMs(process.env);
  const bundle = await buildBotSpeedHarness();

  const results: { style: StyleName; timesMs: number[] }[] = [];
  for (const style of BOT_SPEED_STYLES) {
    const page = await context.newPage();
    await page.setContent(PAGE);
    await page.addScriptTag({ content: bundle });
    const run: BotSpeedRun = await page.evaluate((s) => window.__tlhBotSpeed(s), style);
    await page.close();

    expect(run.style).toBe(style);
    expect(run.samples).toHaveLength(BOT_SPEED_SAMPLES);
    for (const { size, street, quota } of cellQuotas()) {
      const key = `${size}/${street}`;
      const inCell = run.samples.filter((s) => s.size === size && s.street === street);
      expect(inCell, `${style} samples in ${key}`).toHaveLength(quota);
      expect(run.available[key], `${style} decision points in ${key}`).toBeGreaterThanOrEqual(
        quota,
      );
    }
    const timesMs = run.samples.map((s) => s.ms);
    console.log(styleReport(style, timesMs, limit));
    results.push({ style, timesMs });
  }

  const failures = slowStyles(results, limit);
  if (failures.length > 0) console.log(failures.join('\n'));
  expect(failures).toEqual([]);
});
