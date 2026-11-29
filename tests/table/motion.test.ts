import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { handResultView } from '../../src/table/hand-result';
import {
  MOTION_MS,
  NO_MOTION,
  motionFrame,
  motionPlan,
  type MotionFrame,
} from '../../src/table/motion';
import { SPEEDS, dealHand, nextHand, type TableState } from '../../src/table/session';
import { tableView } from '../../src/table/table-view';
import {
  AVA_TURN_FOLD_OUT_HISTORY,
  KINGS_SHOWDOWN,
  MOTION_HISTORY,
  SCENARIO_CODE,
  STORYBOARD_HISTORY,
} from '../support/table-scenarios';

const frameOf = (table: TableState): MotionFrame =>
  motionFrame(table, tableView(table), handResultView(table));

const planAt = (history: readonly TableState[], i: number) =>
  motionPlan(frameOf(history[i - 1] as TableState), frameOf(history[i] as TableState));

describe('motionPlan finds deals, chips to the pot and the pot to the winner', () => {
  it('gives the worked example for every consecutive pair of MOTION_HISTORY', () => {
    expect(MOTION_HISTORY).toHaveLength(7);
    const plans = MOTION_HISTORY.slice(1).map((_, i) => planAt(MOTION_HISTORY, i + 1));
    expect(plans).toEqual([
      { holeCards: true, boardFrom: null, chipsToPot: [], potToWinner: [] },
      NO_MOTION,
      NO_MOTION,
      { holeCards: false, boardFrom: 0, chipsToPot: [1, 2, 5, 6], potToWinner: [] },
      NO_MOTION,
      { holeCards: false, boardFrom: null, chipsToPot: [5], potToWinner: [5] },
    ]);
  });

  it('frames the scenario states as §5 describes', () => {
    expect(frameOf(MOTION_HISTORY[0] as TableState)).toEqual({
      handNumber: 1,
      dealt: false,
      street: null,
      boardCount: 0,
      bets: [],
      winners: [],
    });
    expect(frameOf(MOTION_HISTORY[3] as TableState)).toMatchObject({
      street: 'preflop',
      bets: [1, 2, 5, 6],
    });
    expect(frameOf(MOTION_HISTORY[4] as TableState)).toMatchObject({
      street: 'flop',
      boardCount: 3,
      bets: [],
    });
    expect(frameOf(MOTION_HISTORY[6] as TableState).winners).toEqual([5]);
  });

  it('deals the flop and moves the bets at the storyboard hand’s first flop state', () => {
    const flop = STORYBOARD_HISTORY.findIndex((t) => t.hand?.street === 'flop');
    expect(flop).toBeGreaterThan(0);
    const before = frameOf(STORYBOARD_HISTORY[flop - 1] as TableState);
    expect(before.bets.length).toBeGreaterThan(0);
    expect(planAt(STORYBOARD_HISTORY, flop)).toEqual({
      holeCards: false,
      boardFrom: 0,
      chipsToPot: before.bets,
      potToWinner: [],
    });
  });

  it('moves the returned bet and the pot to Ava when everyone folds to her turn bet', () => {
    expect(planAt(AVA_TURN_FOLD_OUT_HISTORY, AVA_TURN_FOLD_OUT_HISTORY.length - 1)).toEqual({
      holeCards: false,
      boardFrom: null,
      chipsToPot: [1],
      potToWinner: [1],
    });
  });

  it('deals the hole cards of the next hand after a showdown', () => {
    const between = nextHand(KINGS_SHOWDOWN);
    const dealt = dealHand(between, SCENARIO_CODE);
    expect(motionPlan(frameOf(KINGS_SHOWDOWN), frameOf(between))).toEqual(NO_MOTION);
    expect(motionPlan(frameOf(between), frameOf(dealt)).holeCards).toBe(true);
    // Straight from the result to the next deal (one change) is still a new hand.
    expect(motionPlan(frameOf(KINGS_SHOWDOWN), frameOf(dealt))).toEqual({
      holeCards: true,
      boardFrom: null,
      chipsToPot: [],
      potToWinner: [],
    });
  });

  it('plans nothing on mount or between equal frames', () => {
    for (const table of MOTION_HISTORY) {
      const frame = frameOf(table);
      expect(motionPlan(null, frame)).toBe(NO_MOTION);
      expect(motionPlan(frame, frame)).toBe(NO_MOTION);
      expect(motionPlan(frame, { ...frame })).toBe(NO_MOTION);
    }
  });

  it('keeps src/table/motion.ts free of src/ui imports', () => {
    const source = readFileSync(new URL('../../src/table/motion.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/from '\.\.\/ui/);
  });
});

describe("MOTION_MS stays within each speed's limit", () => {
  it('gives every speed an integer duration within its limit', () => {
    const limits = { rapid: 250, realistic: 600 } as const;
    expect(Object.keys(MOTION_MS).sort()).toEqual([...SPEEDS].sort());
    for (const speed of SPEEDS) {
      const ms = MOTION_MS[speed];
      expect(Number.isInteger(ms)).toBe(true);
      expect(ms).toBeGreaterThan(0);
      expect(ms).toBeLessThanOrEqual(limits[speed]);
    }
  });
});
