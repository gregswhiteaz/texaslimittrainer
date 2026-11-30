import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { sitAndGoLevel, sitAndGoStakes } from '../../src/engine/sit-and-go';
import { runPlaytest, type PlayedHand, type PlaytestSummary } from '../../src/playtest/runner';
import { REPO_ROOT, sandboxEnv } from '../support/sandbox';

const SLOW = process.env.TLH_SLOW_TESTS === '1';
const TEST_TIMEOUT_MS = 120_000;
const SIZE = 9;
const SEED = 7;

// The 10,000-hand runs are opt-in (TLH_SLOW_TESTS=1); every push runs the same checks on 1,000 hands (A-6).
const RUNS = [
  { hands: 10_000, test: it.runIf(SLOW), suffix: ' (10,000 hands)' },
  { hands: 1_000, test: it, suffix: '' },
];

interface Run {
  readonly played: readonly PlayedHand[];
  readonly summary: PlaytestSummary;
  /** Each hand's position in its own sit-and-go (1 at a fresh sit-and-go). */
  readonly positions: readonly number[];
  /** Indexes in `played` of the hands that ended a sit-and-go. */
  readonly completions: readonly number[];
}

/** `runPlaytest` as the CLI runs `--game sng --size 9 --seed 7`, run once per hand count and shared. */
const runs = new Map<number, Run>();
function sngRun(hands: number): Run {
  let run = runs.get(hands);
  if (run === undefined) {
    const played: PlayedHand[] = [];
    const summary = runPlaytest({ hands, seed: SEED, size: SIZE, game: 'sng' }, (hand) =>
      played.push(hand),
    );
    const positions: number[] = [];
    const completions: number[] = [];
    let position = 0;
    let fresh = true;
    played.forEach((hand, i) => {
      position = fresh ? 1 : position + 1;
      positions.push(position);
      fresh = hand.final.players.filter((p) => p.stack > 0).length < 2;
      if (fresh) completions.push(i);
    });
    run = { played, summary, positions, completions };
    runs.set(hands, run);
  }
  return run;
}

/** `npm run playtest -- --game sng --size 9 --hands <hands> --seed 7`. */
function sngCli(hands: number) {
  const result = spawnSync(
    'npm',
    [
      'run',
      'playtest',
      '--',
      '--game',
      'sng',
      '--size',
      String(SIZE),
      '--hands',
      String(hands),
      '--seed',
      String(SEED),
    ],
    { cwd: REPO_ROOT, env: sandboxEnv(), encoding: 'utf8', timeout: TEST_TIMEOUT_MS },
  );
  return { status: result.status, lines: result.stdout.split('\n') };
}

describe('sit-and-go levels playtest acceptance', () => {
  for (const { hands, test, suffix } of RUNS) {
    test(
      `the 9-player seed 7 sit-and-go playtest deals every hand at its level with zero violations${suffix}`,
      () => {
        const cli = sngCli(hands);
        expect(cli.status).toBe(0);
        expect(cli.lines).toContain('Invariant violations: 0');
        expect(cli.lines).toContain(`Hands played: ${hands}`);

        const { played, summary, positions } = sngRun(hands);
        expect(played).toHaveLength(hands);
        expect(summary.violations).toBe(0);
        played.forEach((hand, i) => {
          const position = positions[i] as number;
          const level = sitAndGoLevel(position);
          const stakes = sitAndGoStakes(level);
          const where = `hand ${hand.number} (hand ${position} of its sit-and-go)`;
          expect(hand.record.stakes, where).toEqual(stakes);
          expect(hand.final.stakes, where).toEqual(stakes);
          expect(hand.record.level, where).toBe(level);
          expect(hand.final.level, where).toBe(level);
          expect(hand.violations, where).toBe(0);
          const stackOf = (seat: number) =>
            hand.record.seats.find((s) => s.seat === seat)?.stack ?? 0;
          const [sb, bb] = hand.final.actions;
          expect(sb?.type, where).toBe('small-blind');
          expect(bb?.type, where).toBe('big-blind');
          expect(sb?.added, where).toBe(Math.min(stakes.smallBlind, stackOf(sb?.seat as number)));
          expect(bb?.added, where).toBe(Math.min(stakes.bigBlind, stackOf(bb?.seat as number)));
        });
        // The run reaches the final level, so every level's limits were dealt.
        expect(Math.max(...positions)).toBeGreaterThan(90);
      },
      TEST_TIMEOUT_MS,
    );

    test(
      `more than one sit-and-go completes and each restarts at level 1 with 1,500 chips${suffix}`,
      () => {
        const { played, completions } = sngRun(hands);
        expect(completions.length).toBeGreaterThan(1);
        for (const i of completions) {
          const next = played[i + 1];
          if (next === undefined) continue;
          const where = `hand ${next.number}`;
          expect(next.record.seats, where).toEqual(
            Array.from({ length: SIZE }, (_, s) => ({ seat: s + 1, stack: 1500 })),
          );
          expect(next.record.button, where).toBe(1);
          expect(next.record.level, where).toBe(1);
          expect(next.final.level, where).toBe(1);
          expect(
            next.final.actions.slice(0, 2).map((a) => a.added),
            where,
          ).toEqual([10, 20]);
        }
      },
      TEST_TIMEOUT_MS,
    );
  }
});
