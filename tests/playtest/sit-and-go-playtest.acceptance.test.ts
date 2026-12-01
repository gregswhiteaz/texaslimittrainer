import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkStep } from '../../src/engine/invariants';
import type { PlayerView } from '../../src/engine/player-view';
import {
  SIT_AND_GO_LEVELS,
  SIT_AND_GO_STARTING_CHIPS,
  sitAndGoStakes,
} from '../../src/engine/sit-and-go';
import * as runner from '../../src/playtest/runner';
import {
  GAMES,
  composeChecks,
  replayHand,
  runPlaytest,
  type PlayedHand,
  type PlaytestOptions,
  type PlaytestSeams,
} from '../../src/playtest/runner';
import {
  SIT_AND_GO_LEVEL_1,
  SIT_AND_GO_STARTING_CHIPS as SESSION_STARTING_CHIPS,
  stakesFor,
} from '../../src/table/session';
import { REPO_ROOT, sandboxEnv } from '../support/sandbox';

const SLOW = process.env.TLH_SLOW_TESTS === '1';
const TEST_TIMEOUT_MS = 120_000;
const TABLE_LINE =
  'Table: 6 players, sit-and-go 20/40 (blinds 10/20), 1500 chips each, busted seats sit out, a new sit-and-go starts when one player has all the chips';

// The 10,000-hand runs are opt-in (TLH_SLOW_TESTS=1); every push runs the same checks on 1,000 hands (A-6).
const RUNS = [
  { hands: 10_000, test: it.runIf(SLOW), suffix: ' (10,000 hands)' },
  { hands: 1_000, test: it, suffix: '' },
];

function collect(options: PlaytestOptions, seams?: PlaytestSeams) {
  const played: PlayedHand[] = [];
  const summary = runPlaytest(options, (hand) => played.push(hand), seams);
  return { played, summary };
}

/** `runPlaytest` as the CLI runs `--game sng --size 6 --seed 42`, keeping every decision's view. */
const sngRuns = new Map<number, ReturnType<typeof collect> & { views: PlayerView[] }>();
function sngRun(hands: number) {
  let run = sngRuns.get(hands);
  if (run === undefined) {
    const views: PlayerView[] = [];
    const capture = (_step: unknown, view?: PlayerView) => {
      if (view !== undefined) views.push(view);
      return [];
    };
    run = {
      ...collect(
        { hands, seed: 42, size: 6, game: 'sng' },
        { onAction: composeChecks(checkStep, capture) },
      ),
      views,
    };
    sngRuns.set(hands, run);
  }
  return run;
}

/** `npm run playtest -- --game sng --size 6 --hands <hands> --seed 42`, spawned once per call. */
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
      '6',
      '--hands',
      String(hands),
      '--seed',
      '42',
    ],
    { cwd: REPO_ROOT, env: sandboxEnv(), encoding: 'utf8', timeout: TEST_TIMEOUT_MS },
  );
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}
const firstCli = new Map<number, ReturnType<typeof sngCli>>();
function sharedCli(hands: number) {
  let cli = firstCli.get(hands);
  if (cli === undefined) {
    cli = sngCli(hands);
    firstCli.set(hands, cli);
  }
  return cli;
}

const fresh = (n: number) => Array.from({ length: n }, (_, i) => ({ seat: i + 1, stack: 1500 }));
const sum = (stacks: readonly { stack: number }[]) => stacks.reduce((t, s) => t + s.stack, 0);
const finished = (hand: PlayedHand) => hand.final.players.filter((p) => p.stack > 0).length < 2;

describe('sit-and-go playtest acceptance', () => {
  for (const { hands, test, suffix } of RUNS) {
    test(
      `the sit-and-go playtest starts at 1,500 chips a seat, keeps 9,000 chips at the table and reports no violations${suffix}`,
      () => {
        const { played, summary } = sngRun(hands);
        expect(played).toHaveLength(hands);
        let starts = 0;
        played.forEach((hand, i) => {
          const { record, final } = hand;
          if (i === 0 || finished(played[i - 1] as PlayedHand)) {
            starts++;
            expect(record.seats, `hand ${hand.number}`).toEqual(fresh(6));
            const blinds = final.actions.slice(0, 2).map((a) => [a.type, a.amount]);
            expect(blinds).toEqual([
              ['small-blind', 10],
              ['big-blind', 20],
            ]);
          }
          expect(sum(record.seats), `hand ${hand.number}`).toBe(9000);
          expect(sum(final.players), `hand ${hand.number}`).toBe(9000);
          expect(hand.violations).toBe(0);
        });
        expect(starts).toBeGreaterThanOrEqual(1);
        expect(summary.violations).toBe(0);

        const cli = sharedCli(hands);
        expect(cli.status).toBe(0);
        const lines = cli.stdout.split('\n');
        expect(lines).toContain(`Options: --hands ${hands} --seed 42 --size 6 --game sng`);
        expect(lines).toContain(TABLE_LINE);
        expect(lines).toContain(`Hands played: ${hands}`);
        expect(lines).toContain('Invariant violations: 0');
      },
      TEST_TIMEOUT_MS,
    );

    test(
      `the same sit-and-go playtest seed and options give byte-identical output${suffix}`,
      () => {
        const first = sharedCli(hands);
        const second = sngCli(hands);
        expect(first.status).toBe(0);
        expect(second.status).toBe(0);
        expect(second.stdout).toBe(first.stdout);
        expect(second.stderr).toBe(first.stderr);
      },
      TEST_TIMEOUT_MS,
    );
  }

  it(
    'playtest hands and views carry the game type and level from the one sit-and-go definition',
    () => {
      const { played, views } = sngRun(1_000);
      expect(views.length).toBeGreaterThan(0);
      for (const view of views) {
        expect(view.gameType).toBe('sit-and-go');
        expect(Number.isSafeInteger(view.level) && (view.level as number) >= 1).toBe(true);
        expect(view.stakes).toEqual(sitAndGoStakes(view.level as number));
      }
      played.forEach((hand, i) => {
        if (i === 0 || finished(played[i - 1] as PlayedHand)) expect(hand.final.level).toBe(1);
      });
      const replayed = replayHand((played[0] as PlayedHand).record);
      expect([replayed.gameType, replayed.level]).toEqual(['sit-and-go', 1]);

      const cashViews: PlayerView[] = [];
      collect(
        { hands: 200, seed: 42, size: 6 },
        {
          onAction: composeChecks(checkStep, (_step, view) => {
            if (view !== undefined) cashViews.push(view);
            return [];
          }),
        },
      );
      expect(cashViews.length).toBeGreaterThan(0);
      for (const view of cashViews) expect([view.gameType, view.level]).toEqual(['cash', null]);

      // One source of truth for the sit-and-go numbers.
      expect(GAMES.sng.stakes).toBe(SIT_AND_GO_LEVELS[0]);
      expect(GAMES.sng.startingStack).toBe(1500);
      expect(GAMES.sng.startingStack).toBe(SIT_AND_GO_STARTING_CHIPS);
      expect(SESSION_STARTING_CHIPS).toBe(SIT_AND_GO_STARTING_CHIPS);
      expect(stakesFor(SIT_AND_GO_LEVEL_1)).toEqual(sitAndGoStakes(1));
      expect(runner).not.toHaveProperty('SNG_STAKES');
      expect(runner).not.toHaveProperty('SNG_STARTING_CHIPS');
      for (const path of ['src/table/session.ts', 'src/playtest/runner.ts']) {
        const source = readFileSync(join(REPO_ROOT, path), 'utf8');
        for (const pattern of [
          /SNG_STAKES|SNG_STARTING_CHIPS/,
          /SIT_AND_GO_STARTING_CHIPS\s*=\s*\d/,
          /smallBlind:\s*10\b/,
          /smallBet:\s*20\b/,
        ]) {
          expect(source, `${path} ${pattern}`).not.toMatch(pattern);
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'a finished sit-and-go is followed by a fresh one at 1,500 chips a seat',
    () => {
      const { played, summary } = collect({ hands: 1_000, seed: 42, size: 2, game: 'sng' });
      let finishes = 0;
      played.forEach((hand, i) => {
        if (i > 0 && finished(played[i - 1] as PlayedHand)) {
          expect(hand.record.seats, `hand ${hand.number}`).toEqual(fresh(2));
          expect(hand.record.button).toBe(1);
        }
        if (finished(hand)) finishes++;
        expect(sum(hand.record.seats), `hand ${hand.number}`).toBe(3000);
        expect(sum(hand.final.players), `hand ${hand.number}`).toBe(3000);
      });
      expect(finishes).toBeGreaterThanOrEqual(1);
      expect(summary.violations).toBe(0);
    },
    TEST_TIMEOUT_MS,
  );
});
