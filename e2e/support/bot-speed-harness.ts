import type { StyleName } from '../../src/bots/style';
import { botDecisionSeed } from '../../src/engine/bot-random';
import type { PlayerView } from '../../src/engine/player-view';
import { runPlaytest } from '../../src/playtest/runner';
import { handleAdviceRequest } from '../../src/table/advice-service';
import { BOT_SPEED_SIZES, cellQuotas, type BotSpeedStreet } from '../../tests/support/bot-speed';

// Test-only page script (TASK-6.13): never imported by the app, built by table-harness-bundle.ts.
// Samples real bot decision points with the playtest runner and times each through the worker's handler.
export interface BotSpeedRun {
  style: StyleName;
  /** One entry per sample, in sample order. */
  samples: { size: number; street: BotSpeedStreet; ms: number }[];
  /** Distinct decision points available per cell, keyed "<size>/<street>". */
  available: Record<string, number>;
}

declare global {
  interface Window {
    __tlhBotSpeed: (style: StyleName) => BotSpeedRun;
  }
}

const USER_SEAT = 1;

function decisionPoints(style: StyleName): Map<string, { view: PlayerView; seed: number }[]> {
  const cells = new Map<string, { view: PlayerView; seed: number }[]>();
  for (const size of BOT_SPEED_SIZES) {
    let buffered: PlayerView[] = [];
    runPlaytest(
      { hands: 200, seed: 42, size, seatStyles: Array<StyleName>(size - 1).fill(style) },
      (hand) => {
        for (const view of buffered) {
          const key = `${size}/${view.street}`;
          const points = cells.get(key) ?? [];
          points.push({ view, seed: botDecisionSeed(hand.record.replayCode, view) });
          cells.set(key, points);
        }
        buffered = [];
      },
      {
        onAction: (step, view) => {
          if (step.action.seat !== USER_SEAT && view !== undefined) buffered.push(view);
          return [];
        },
      },
    );
  }
  return cells;
}

window.__tlhBotSpeed = (style) => {
  const cells = decisionPoints(style);
  const run: BotSpeedRun = { style, samples: [], available: {} };
  let id = 0;
  for (const { size, street, quota } of cellQuotas()) {
    const key = `${size}/${street}`;
    const points = cells.get(key) ?? [];
    run.available[key] = points.length;
    if (points.length < quota) {
      throw new RangeError(
        `${style}: only ${points.length} decision points for ${size} seats ${street}, need ${quota}`,
      );
    }
    for (let k = 0; k < quota; k++) {
      const { view, seed } = points[
        Math.floor((k * points.length) / quota)
      ] as (typeof points)[number];
      id++;
      const start = performance.now();
      const response = handleAdviceRequest({ id, kind: 'bot', view, style, seed });
      const ms = performance.now() - start;
      if (!response.ok) {
        throw new Error(
          `${style} decision failed: ${response.error.name}: ${response.error.message}`,
        );
      }
      run.samples.push({ size, street, ms });
    }
  }
  return run;
};
