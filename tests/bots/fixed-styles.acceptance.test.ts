import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Action } from '../../src/engine/hand';
import type { PlayerView, SeatPolicy } from '../../src/engine/player-view';
import { botDecisionSeed } from '../../src/engine/bot-random';
import type { ReplayCode } from '../../src/engine/deck';
import { checkStep } from '../../src/engine/invariants';
import { CALLING_STATION_STYLE } from '../../src/bots/calling-station';
import { seatLineUp } from '../../src/bots/lineup';
import { MANIAC_STYLE } from '../../src/bots/maniac';
import { ROCK_STYLE } from '../../src/bots/rock';
import { parseStyle, type BotStyleData, type StyleName } from '../../src/bots/style';
import { TAG_STYLE } from '../../src/bots/tag';
import { seatStylesPolicyFactory } from '../../src/playtest/policy';
import {
  composeChecks,
  handReplayCode,
  runPlaytest,
  type ActionHook,
  type PolicyFactory,
} from '../../src/playtest/runner';
import { handleAdviceRequest } from '../../src/table/advice-service';
import { REPO_ROOT } from '../support/sandbox';

const SLOW = process.env.TLH_SLOW_TESTS === '1';
/** AC#2's long run: the literal 5,000 hands only in the opt-in slow group (D-2). */
const HANDS = SLOW ? 5_000 : 500;
const SEED = 14;
const SIZE = 6;
const AC1_HANDS = 300;
const TEST_TIMEOUT_MS = 60_000;
const SLOW_TIMEOUT_MS = 180_000;

const STYLE_DATA: Record<StyleName, BotStyleData> = {
  TAG: TAG_STYLE,
  'Calling station': CALLING_STATION_STYLE,
  Maniac: MANIAC_STYLE,
  Rock: ROCK_STYLE,
};
const STYLE_FILES: Record<StyleName, string> = {
  TAG: 'tag.json',
  'Calling station': 'calling-station.json',
  Maniac: 'maniac.json',
  Rock: 'rock.json',
};
const ALL_STYLES = ['Calling station', 'Maniac', 'Rock', 'TAG'];

/** The style's parameters as plain data. */
function params(style: BotStyleData) {
  return {
    ...style,
    mixedSpots: [...style.mixedSpots.entries()],
    startingRange:
      style.startingRange?.map((spot) => ({ ...spot, hands: [...spot.hands] })) ?? null,
  };
}

function fileParams(style: StyleName) {
  const file = STYLE_FILES[style];
  const raw: unknown = JSON.parse(readFileSync(join(REPO_ROOT, 'src/bots/styles', file), 'utf8'));
  return params(parseStyle(raw, file));
}

/** Seat 1 plays the first legal action type in `order`. */
function firstLegal(order: readonly Action['type'][]): PolicyFactory {
  return () => (view: PlayerView) => {
    for (const type of order) {
      const action = view.legalActions.find((a) => a.type === type);
      if (action) return action;
    }
    throw new Error(`No legal action among ${order.join(', ')}`);
  };
}

/** Counts seat 1's action types, keeping the default checks. */
function countSeat1(): { counts: Record<string, number>; hook: ActionHook } {
  const counts: Record<string, number> = {};
  const hook: ActionHook = (step) => {
    if (step.action.seat === 1) counts[step.action.type] = (counts[step.action.type] ?? 0) + 1;
    return [];
  };
  return { counts, hook: composeChecks(checkStep, hook) };
}

interface Snapshot {
  hand: number;
  seat: number;
  style: StyleName;
  params: ReturnType<typeof params>;
}

function snapshotRun(order: readonly Action['type'][]) {
  const snapshots: Snapshot[] = [];
  const { counts, hook } = countSeat1();
  const summary = runPlaytest(
    { hands: AC1_HANDS, seed: SEED, size: SIZE, lineUp: 'Mixed', userPolicy: firstLegal(order) },
    (hand) => {
      for (const seat of hand.lineUp ?? []) {
        if (seat.kind !== 'bot' || seat.style === null) continue;
        const { style } = seat;
        snapshots.push({
          hand: hand.number,
          seat: seat.seat,
          style,
          params: params(STYLE_DATA[style]),
        });
      }
    },
    { onAction: hook },
  );
  return { summary, snapshots, counts };
}

interface DecisionPoint {
  hand: number;
  code: ReplayCode;
  seat: number;
  style: StyleName;
  view: PlayerView;
  action: Action;
}

const SEATS = seatLineUp('Mixed', SIZE, 1);
const botPolicy = seatStylesPolicyFactory(SEATS);

/** The point's action through the playtest policy and through the app worker's bot request. */
function evaluate(point: DecisionPoint): { playtest: Action; worker: unknown } {
  const policy: SeatPolicy = botPolicy(point.code, point.seat);
  const response = handleAdviceRequest({
    id: 1,
    kind: 'bot',
    view: point.view,
    style: point.style,
    seed: botDecisionSeed(point.code, point.view),
  });
  return { playtest: policy(point.view), worker: response.ok ? response.value : response.error };
}

describe('TASK-6.14 bots keep fixed styles whatever the user does (REQ-029.1)', () => {
  it(
    'bots keep their style file parameters whatever seat 1 plays',
    () => {
      const a = snapshotRun(['call', 'check']);
      const b = snapshotRun(['check', 'fold']);

      expect(a.summary.violations).toBe(0);
      expect(b.summary.violations).toBe(0);
      expect(a.summary.handsPlayed).toBe(AC1_HANDS);
      expect(b.summary.handsPlayed).toBe(AC1_HANDS);
      expect(a.counts.call ?? 0).toBeGreaterThanOrEqual(1);
      expect(['fold', 'bet', 'raise'].filter((t) => t in a.counts)).toEqual([]);
      expect(b.counts.fold ?? 0).toBeGreaterThanOrEqual(1);
      expect(['call', 'bet', 'raise'].filter((t) => t in b.counts)).toEqual([]);

      expect(a.snapshots).toHaveLength(AC1_HANDS * (SIZE - 1));
      expect(b.snapshots).toEqual(a.snapshots);
      const files = Object.fromEntries(
        ALL_STYLES.map((s) => [s, fileParams(s as StyleName)]),
      ) as Record<StyleName, ReturnType<typeof params>>;
      for (const snap of a.snapshots) expect(snap.params).toEqual(files[snap.style]);
      expect([...new Set(a.snapshots.map((s) => s.style))].sort()).toEqual(ALL_STYLES);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'a hand-1 bot decision point gives the same action after the user raised every hand',
    () => {
      const points: DecisionPoint[] = [];
      let handNumber = 1;
      runPlaytest(
        { hands: 3, seed: SEED, size: SIZE, lineUp: 'Mixed' },
        () => {
          handNumber++;
        },
        {
          onAction: composeChecks(checkStep, (step, view) => {
            const seat = step.action.seat;
            const style = SEATS[seat - 1]?.style ?? null;
            if (seat !== 1 && style !== null && view !== undefined) {
              const code = handReplayCode(SEED, handNumber, 'cash');
              points.push({ hand: handNumber, code, seat, style, view, action: step.action });
            }
            return [];
          }),
        },
      );
      expect(points.some((p) => p.hand === 1)).toBe(true);
      expect([...new Set(points.map((p) => p.style))].sort()).toEqual(ALL_STYLES);

      const baseline = points.map(evaluate);
      for (const [i, point] of points.entries()) {
        expect(baseline[i]).toEqual({ playtest: point.action, worker: point.action });
      }
      const stylesBefore = ALL_STYLES.map((s) => params(STYLE_DATA[s as StyleName]));

      const { counts, hook } = countSeat1();
      const summary = runPlaytest(
        {
          hands: HANDS,
          seed: SEED + 1,
          size: SIZE,
          lineUp: 'Mixed',
          userPolicy: firstLegal(['raise', 'bet', 'call', 'check']),
        },
        undefined,
        { onAction: hook },
      );
      console.log(`AC#2 long run: ${HANDS} hands`);
      expect(summary.violations).toBe(0);
      expect(summary.handsPlayed).toBe(HANDS);
      expect(counts.raise ?? 0).toBeGreaterThanOrEqual(1);
      expect(counts.fold).toBeUndefined();

      expect(points.map(evaluate)).toEqual(baseline);
      expect(ALL_STYLES.map((s) => params(STYLE_DATA[s as StyleName]))).toEqual(stylesBefore);
    },
    SLOW ? SLOW_TIMEOUT_MS : TEST_TIMEOUT_MS,
  );

  it('the 5,000-hand run is opt-in and listed in test:slow', () => {
    const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    const slow = pkg.scripts['test:slow'] ?? '';
    expect(slow.startsWith('TLH_SLOW_TESTS=1 ')).toBe(true);
    expect(slow.split(' ')).toContain('tests/bots/fixed-styles.acceptance.test.ts');
    expect(pkg.scripts.test).toBe('vitest run --coverage');
    expect(HANDS).toBe(process.env.TLH_SLOW_TESTS === '1' ? 5_000 : 500);
  });
});
