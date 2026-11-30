import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { checkStep } from '../../src/engine/invariants';
import { runPlaytest, type PlayedHand } from '../../src/playtest/runner';
import { REPO_ROOT, sandboxEnv } from '../support/sandbox';

const SLOW = process.env.TLH_SLOW_TESTS === '1';
const TEST_TIMEOUT_MS = 120_000;

// TASK-5.2 A-6: the 10,000-hand runs are opt-in (TLH_SLOW_TESTS=1); every push runs the same checks on 1,000.
const RUNS = [
  { hands: 10_000, test: it.runIf(SLOW), suffix: ' (10,000 hands)' },
  { hands: 1_000, test: it, suffix: '' },
];

const liveSeats = (hand: PlayedHand): number[] =>
  hand.final.players.filter((p) => p.stack > 0).map((p) => p.seat);

/** Plays `hands` seed-42 sit-and-go hands at `size` and checks each sit-and-go in them. Returns the endings. */
function checkSitAndGos(hands: number, size: number): number {
  const played: PlayedHand[] = [];
  const summary = runPlaytest({ hands, seed: 42, size, game: 'sng' }, (h) => played.push(h), {
    onAction: checkStep,
  });
  expect(played).toHaveLength(hands);
  // Mismatches are collected and checked once: an expect per hand is slow over 10,000 hands.
  const seatsAdded: number[] = [];
  const badEndings: number[] = [];
  let endings = 0;
  played.forEach((hand, i) => {
    const previous = played[i - 1];
    const starts =
      previous === undefined || liveSeats(previous).length < 2 || previous.violations > 0;
    // Never a seat added: each later hand is dealt to exactly the seats that kept chips.
    if (!starts && hand.record.seats.map((s) => s.seat).join() !== liveSeats(previous).join()) {
      seatsAdded.push(hand.number);
    }
    if (liveSeats(hand).length < 2) {
      endings++;
      const winners = hand.final.players.filter((p) => p.stack > 0);
      if (winners.length !== 1 || winners[0]?.stack !== 1500 * size) badEndings.push(hand.number);
    }
  });
  expect(seatsAdded).toEqual([]);
  expect(badEndings).toEqual([]);
  expect(summary.violations).toBe(0);
  return endings;
}

describe('sit-and-go empty seats playtest acceptance', () => {
  for (const { hands, test, suffix } of RUNS) {
    test(
      `no sit-and-go seats a bot after its first hand and each ends when one player holds every chip${suffix}`,
      () => {
        checkSitAndGos(hands, 6);
        expect(checkSitAndGos(1_000, 2)).toBeGreaterThanOrEqual(1);
      },
      TEST_TIMEOUT_MS,
    );
  }

  it.runIf(SLOW)(
    'the 10,000-hand sit-and-go playtest command exits 0 with no violations',
    () => {
      const result = spawnSync(
        'npm',
        [
          'run',
          'playtest',
          '--',
          '--game',
          'sng',
          '--size',
          '6',
          '--hands',
          '10000',
          '--seed',
          '42',
        ],
        { cwd: REPO_ROOT, env: sandboxEnv(), encoding: 'utf8', timeout: TEST_TIMEOUT_MS },
      );
      expect(result.status).toBe(0);
      expect(result.stdout.split('\n')).toContain('Invariant violations: 0');
    },
    TEST_TIMEOUT_MS,
  );
});
