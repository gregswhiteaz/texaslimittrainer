import { describe, expect, it, vi } from 'vitest';
import { main } from '../../src/playtest/cli';
import {
  MILLION_USAGE,
  combineShards,
  millionMain,
  parseBotRows,
  parseMillionArgs,
  planGameShards,
  planLineUpShards,
  planShards,
  planStrengthShards,
  REPORT_ONLY_LINE_UPS,
  STRENGTH_LINE_UPS,
  readShard,
  runShards,
  shardArgs,
  shardNodeArgs,
  type Shard,
  type ShardResult,
  type ShardRun,
  type ShardRunner,
} from '../../src/playtest/shards';

vi.setConfig({ testTimeout: 30_000 });

const PLAN_ERROR = 'Total hands must be a whole number from 9 to 1000000000';
const HANDS_ERROR = 'Error: --hands must be a whole number from 9 to 1000000000.';
const LINEUP_HANDS_ERROR =
  'Error: --hands must be a whole number from 27 to 1000000000 with --lineups.';

/** The real CLI's report for a shard, in-process with default seams. */
function cliRun(shard: Shard, extra: string[] = []): ShardRun {
  let stdout = '';
  let stderr = '';
  const code = main([...shardArgs(shard), ...extra], {
    out: (t) => (stdout += t),
    err: (t) => (stderr += t),
  });
  return { code, stdout, stderr };
}

const cleanRunner: ShardRunner = (shard) => Promise.resolve(cliRun(shard));

async function capture(argv: string[], runner: ShardRunner, concurrency = 4) {
  let out = '';
  let err = '';
  const code = await millionMain(
    argv,
    { out: (t) => (out += t), err: (t) => (err += t) },
    runner,
    concurrency,
  );
  return { code, out, err, lines: out.split('\n') };
}

/** Runs `--hands 9` with shard 4 replaced by `run4`. */
const withShard4 = (run4: () => Promise<ShardRun>) =>
  capture(['--hands', '9'], (shard) => (shard.index === 4 ? run4() : cleanRunner(shard)));

describe('Shards', () => {
  it('plan, arguments and concurrency', async () => {
    expect(planShards(10).map((s) => s.hands)).toEqual([2, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(planShards(900).map((s) => s.hands)).toEqual(Array<number>(9).fill(100));
    for (const bad of [8, 9.5, 1_000_000_001, Number.NaN]) {
      expect(() => planShards(bad)).toThrow(new RangeError(PLAN_ERROR));
    }
    expect(planShards(1_000_000_000).reduce((sum, s) => sum + s.hands, 0)).toBe(1_000_000_000);

    expect(parseMillionArgs([])).toEqual({
      kind: 'run',
      hands: 1_000_000,
      lineUps: false,
      strength: false,
    });
    expect(parseMillionArgs(['--hands', '9'])).toEqual({
      kind: 'run',
      hands: 9,
      lineUps: false,
      strength: false,
    });
    expect(parseMillionArgs(['--hands', '1000000000'])).toEqual({
      kind: 'run',
      hands: 1_000_000_000,
      lineUps: false,
      strength: false,
    });
    for (const value of ['8', '1e6', '-5', '1000000001', '', ' 9']) {
      expect(parseMillionArgs(['--hands', value])).toEqual({ kind: 'error', message: HANDS_ERROR });
    }
    const error = (message: string) => ({ kind: 'error', message });
    expect(parseMillionArgs(['--seed', '1'])).toEqual(error('Error: unknown option.'));
    expect(parseMillionArgs(['--hands'])).toEqual(error('Error: --hands needs a value.'));
    expect(parseMillionArgs(['--hands', '--help'])).toEqual(error('Error: --hands needs a value.'));
    expect(parseMillionArgs(['--hands', '9', '--hands', '10'])).toEqual(
      error('Error: --hands given more than once.'),
    );
    expect(parseMillionArgs(['--help', '--hands', '9'])).toEqual(
      error('Error: --help cannot be combined with other options.'),
    );
    expect(parseMillionArgs(['--help', '--help'])).toEqual(
      error('Error: --help given more than once.'),
    );
    expect(parseMillionArgs(['--help'])).toEqual({ kind: 'help' });

    const neverCalled: ShardRunner = () => {
      throw new Error('runner called');
    };
    expect(await capture(['--help'], neverCalled)).toMatchObject({
      code: 0,
      out: MILLION_USAGE,
      err: '',
    });
    expect(await capture(['--hands', '8'], neverCalled)).toMatchObject({
      code: 2,
      out: '',
      err: `${HANDS_ERROR}\n${MILLION_USAGE}`,
    });

    const plan = planShards(9);
    const started: number[] = [];
    const pending: { index: number; settle: () => void }[] = [];
    let maxPending = 0;
    const runner: ShardRunner = (shard) =>
      new Promise((resolve) => {
        started.push(shard.index);
        pending.push({ index: shard.index, settle: () => resolve(cliRun(shard)) });
        maxPending = Math.max(maxPending, pending.length);
      });
    const running = runShards(plan, runner, 2);
    // Settle the newest pending call first, so shards finish in reverse order of starting.
    while (started.length < plan.length || pending.length > 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      pending.pop()?.settle();
    }
    const results = await running;
    expect(maxPending).toBeLessThanOrEqual(2);
    expect(started).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(results.map((r) => r.shard.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(results.every((r) => r.passed)).toBe(true);

    let wide = 0;
    let open = 0;
    await runShards(
      plan,
      (shard) => {
        open++;
        wide = Math.max(wide, open);
        return Promise.resolve().then(() => {
          open--;
          return cliRun(shard);
        });
      },
      20,
    );
    expect(wide).toBe(9);

    for (const bad of [0, 1.5, -1]) {
      await expect(runShards(plan, cleanRunner, bad)).rejects.toThrow(
        new RangeError('Concurrency must be a whole number of at least 1'),
      );
    }

    expect(shardNodeArgs({ index: 5, size: 6, hands: 111111, seed: 1000006 })).toEqual([
      '--import',
      './tools/playtest/resolve-ts.js',
      'tools/playtest/main.ts',
      '--hands',
      '111111',
      '--seed',
      '1000006',
      '--size',
      '6',
    ]);
  });

  it('a failed or mismatched shard fails the run', async () => {
    const crashed = await withShard4(() =>
      Promise.resolve({ code: null, stdout: '', stderr: 'boom' }),
    );
    expect(crashed.code).toBe(1);
    expect(crashed.err).toBe('');
    const after4 = crashed.lines.indexOf(
      'Shard 4 of 9: npm run playtest -- --hands 1 --seed 1000005 --size 5',
    );
    expect(crashed.lines.slice(after4 + 1, after4 + 4)).toEqual([
      'Shard 4 failed: stopped before finishing',
      'Shard 4 stderr:',
      'boom',
    ]);
    expect(crashed.lines.slice(crashed.lines.indexOf('Combined report'))).toEqual([
      'Combined report',
      'Shards passed: 8 of 9',
      'Hands played: 8',
      'Invariant violations: 0',
      'Violations by invariant: chips 0, legal-action 0, bet-cap 0, pot-eligibility 0, cards 0',
      'Result: FAIL',
      '',
    ]);

    const rejected = await withShard4(() => Promise.reject(new Error('spawn failed')));
    expect(rejected.code).toBe(1);
    expect(rejected.lines).toContain('Shard 4 failed: stopped before finishing');
    expect(rejected.lines).toContain('Error: spawn failed');
    expect(rejected.lines).toContain('Shards passed: 8 of 9');

    const thrown = await capture(['--hands', '9'], (shard) => {
      if (shard.index === 4) throw new Error('sync failure');
      return cleanRunner(shard);
    });
    expect(thrown.lines).toContain('Shard 4 failed: stopped before finishing');
    expect(thrown.lines).toContain('Error: sync failure');

    const exit3 = await withShard4(() =>
      Promise.resolve({ code: 3, stdout: 'partial', stderr: '' }),
    );
    expect(exit3.code).toBe(1);
    expect(exit3.out).toContain('partial\nShard 4 failed: exit code 3\nShard 5 of 9: ');
    expect(exit3.lines).not.toContain('Shard 4 stderr:');

    const shard: Shard = planShards(9)[3] as Shard;
    const clean = cliRun(shard);
    const mismatch = 'report does not match the shard plan';
    const problem = (run: ShardRun) => readShard(shard, run).problem;
    expect(readShard(shard, clean)).toMatchObject({
      passed: true,
      handsPlayed: 1,
      violations: 0,
      problem: null,
      violationCounts: {
        chips: 0,
        'legal-action': 0,
        'bet-cap': 0,
        'pot-eligibility': 0,
        cards: 0,
      },
    });
    expect(problem(cliRun(shard, ['--game', 'sng']))).toBe(mismatch);
    expect(
      problem({ ...clean, stdout: clean.stdout.replace('Hands played: 1\n', 'Hands played: 2\n') }),
    ).toBe(mismatch);
    expect(
      problem({
        ...clean,
        stdout: clean.stdout.replace('Invariant violations: 0\n', 'Invariant violations: 1\n'),
      }),
    ).toBe(mismatch);
    expect(
      problem({
        ...clean,
        stdout: clean.stdout.replace('Invariant violations: 0\n', 'Invariant violations: x\n'),
      }),
    ).toBe(mismatch);
    expect(problem({ ...clean, stdout: `${clean.stdout}${clean.stdout}` })).toBe(mismatch);
    expect(problem({ ...clean, code: 1 })).toBe(mismatch);
    const violating = {
      code: 1,
      stdout: clean.stdout.replace('Invariant violations: 0\n', 'Invariant violations: 1\n'),
      stderr: '',
    };
    expect(problem(violating)).toBe(mismatch);
    expect(
      problem({ ...violating, stdout: `${violating.stdout}Violations by invariant: chips one\n` }),
    ).toBe(mismatch);
    expect(
      readShard(shard, {
        ...violating,
        stdout: `${violating.stdout}Violations by invariant: chips 1, constructor 2\n`,
      }),
    ).toMatchObject({
      passed: false,
      problem: null,
      violations: 1,
      handsPlayed: 1,
      violationCounts: { chips: 1, constructor: 2 },
    });
    expect(problem({ code: 0, stdout: '', stderr: '' })).toBe(mismatch);
  });

  it('sums the same invariant across shards', () => {
    const [first, second] = planShards(9) as [Shard, Shard];
    const failing = (shard: Shard, chips: number): ShardResult => ({
      shard,
      run: { code: 1, stdout: '', stderr: '' },
      passed: false,
      handsPlayed: 1,
      violations: chips,
      violationCounts: { chips },
      problem: null,
    });
    const combined = combineShards([failing(first, 2), failing(second, 3)]);
    expect(combined.violationCounts.chips).toBe(5);
    expect(combined.violations).toBe(5);
  });

  it('--lineups parsing and the line-up shard plan', async () => {
    const run = (hands: number) => ({ kind: 'run', hands, lineUps: true, strength: false });
    expect(parseMillionArgs(['--lineups'])).toEqual(run(1_000_000));
    expect(parseMillionArgs(['--hands', '270', '--lineups'])).toEqual(run(270));
    expect(parseMillionArgs(['--lineups', '--hands', '270'])).toEqual(run(270));
    expect(parseMillionArgs(['--lineups', '--hands', '27'])).toEqual(run(27));
    expect(parseMillionArgs(['--lineups', '--hands', '1000000000'])).toEqual(run(1_000_000_000));
    expect(parseMillionArgs([])).toEqual({
      kind: 'run',
      hands: 1_000_000,
      lineUps: false,
      strength: false,
    });
    const error = (message: string) => ({ kind: 'error', message });
    expect(parseMillionArgs(['--lineups', '--lineups'])).toEqual(
      error('Error: --lineups given more than once.'),
    );
    for (const value of ['26', '9', '1000000001', '1e3', '']) {
      expect(parseMillionArgs(['--lineups', '--hands', value])).toEqual(error(LINEUP_HANDS_ERROR));
    }
    expect(parseMillionArgs(['--help', '--lineups'])).toEqual(
      error('Error: --help cannot be combined with other options.'),
    );
    expect(parseMillionArgs(['--lineups', '--help'])).toEqual(
      error('Error: --help cannot be combined with other options.'),
    );

    const neverCalled: ShardRunner = () => {
      throw new Error('runner called');
    };
    for (const [argv, message] of [
      [['--lineups', '--hands', '26'], LINEUP_HANDS_ERROR],
      [['--lineups', '--lineups'], 'Error: --lineups given more than once.'],
    ] as const) {
      expect(await capture([...argv], neverCalled)).toMatchObject({
        code: 2,
        out: '',
        err: `${message}\n${MILLION_USAGE}`,
      });
    }
    expect(MILLION_USAGE).toContain('[--lineups | --strength | --games]');

    for (const bad of [26, 27.5, 1_000_000_001, Number.NaN]) {
      expect(() => planLineUpShards(bad)).toThrow(
        new RangeError('Total hands must be a whole number from 27 to 1000000000'),
      );
    }
    const plan = planLineUpShards(28);
    expect(plan.map((s) => s.hands)).toEqual([2, ...Array<number>(26).fill(1)]);
    expect(plan.map((s) => s.index)).toEqual(Array.from({ length: 27 }, (_, i) => i + 1));
    expect(plan[0]).toEqual({ index: 1, size: 2, hands: 2, seed: 1000102, lineUp: 'mixed' });
    expect(plan[13]).toEqual({ index: 14, size: 6, hands: 1, seed: 1000206, lineUp: 'tough' });
    expect(plan[26]).toEqual({ index: 27, size: 10, hands: 1, seed: 1000310, lineUp: 'soft' });
    expect(planLineUpShards(1_000_000_000).reduce((sum, s) => sum + s.hands, 0)).toBe(
      1_000_000_000,
    );
    expect(shardArgs(plan[13] as Shard)).toEqual([
      '--hands',
      '1',
      '--seed',
      '1000206',
      '--size',
      '6',
      '--lineup',
      'tough',
    ]);
    expect(shardNodeArgs(plan[0] as Shard).slice(-2)).toEqual(['--lineup', 'mixed']);

    // A line-up run reports hands per line-up and size; a failed shard counts 0 in its cell.
    const lineUpRun = await capture(['--lineups', '--hands', '27'], (shard) =>
      shard.index === 5
        ? Promise.resolve({ code: null, stdout: '', stderr: '' })
        : cleanRunner(shard),
    );
    expect(lineUpRun.code).toBe(1);
    expect(lineUpRun.lines[1]).toBe(
      'Plan: 27 cash hands over line-ups mixed, tough and soft at table sizes 2 to 10 in 27 shards, one seed per shard',
    );
    expect(lineUpRun.lines).toContain(
      'Shard 27 of 27: npm run playtest -- --hands 1 --seed 1000310 --size 10 --lineup soft',
    );
    const cells = (counts: number[]) =>
      counts.map((count, i) => `size ${i + 2} ${count}`).join(', ');
    expect(lineUpRun.lines.slice(lineUpRun.lines.indexOf('Combined report'))).toEqual([
      'Combined report',
      'Shards passed: 26 of 27',
      'Hands played: 26',
      `Hands for line-up mixed: ${cells([1, 1, 1, 1, 0, 1, 1, 1, 1])}`,
      `Hands for line-up tough: ${cells(Array<number>(9).fill(1))}`,
      `Hands for line-up soft: ${cells(Array<number>(9).fill(1))}`,
      'Invariant violations: 0',
      'Violations by invariant: chips 0, legal-action 0, bet-cap 0, pot-eligibility 0, cards 0',
      'Result: FAIL',
      '',
    ]);
  });

  it('--strength parsing and the strength shard plan', async () => {
    const run = (hands: number) => ({ kind: 'run', hands, lineUps: false, strength: true });
    expect(parseMillionArgs(['--strength'])).toEqual(run(300_000));
    expect(parseMillionArgs(['--strength', '--hands', '6'])).toEqual(run(6));
    expect(parseMillionArgs(['--hands', '1000000000', '--strength'])).toEqual(run(1_000_000_000));
    const error = (message: string) => ({ kind: 'error', message });
    const strengthHands =
      'Error: --hands must be a whole number from 6 to 1000000000 with --strength.';
    for (const value of ['5', '0', '1000000001', '1e3', '']) {
      expect(parseMillionArgs(['--hands', value, '--strength'])).toEqual(error(strengthHands));
    }
    expect(parseMillionArgs(['--strength', '--lineups'])).toEqual(
      error('Error: --strength cannot be combined with --lineups.'),
    );
    expect(parseMillionArgs(['--lineups', '--strength', '--hands', '600'])).toEqual(
      error('Error: --strength cannot be combined with --lineups.'),
    );
    expect(parseMillionArgs(['--strength', '--strength'])).toEqual(
      error('Error: --strength given more than once.'),
    );
    expect(parseMillionArgs(['--help', '--strength'])).toEqual(
      error('Error: --help cannot be combined with other options.'),
    );
    expect(MILLION_USAGE.split('\n')[0]).toBe(
      'Usage: npm run playtest:million -- [--hands <9-1000000000>] [--lineups | --strength | --games]',
    );
    expect(MILLION_USAGE).toContain(
      "\n--strength: TAG against five Calling stations, five Maniacs and five Rocks at table size 6 (300000 hands by default, 6 or more), at most 100000 hands per shard, seeds 42 up within each line-up; fails unless TAG's pooled lower 95% bound is above 0 BB/100 against the Calling stations and the Rocks; the Maniac table is reported only (REQ-030.2)\n",
    );

    const [stations, maniacs, rocks] = STRENGTH_LINE_UPS;
    expect(STRENGTH_LINE_UPS).toEqual([
      'tag,calling-station,calling-station,calling-station,calling-station,calling-station',
      'tag,maniac,maniac,maniac,maniac,maniac',
      'tag,rock,rock,rock,rock,rock',
    ]);
    expect(planStrengthShards(300_000)).toEqual(
      [stations, maniacs, rocks].map((lineUp, i) => ({
        index: i + 1,
        size: 6,
        hands: 100_000,
        seed: 42,
        lineUp,
      })),
    );
    const million = planStrengthShards(1_000_000);
    expect(million.map((s) => s.index)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    expect(million.map((s) => [s.lineUp, s.hands, s.seed])).toEqual([
      ...[83334, 83334, 83333, 83333].map((h, j) => [stations, h, 42 + j]),
      ...[83334, 83333, 83333, 83333].map((h, j) => [maniacs, h, 42 + j]),
      ...[83334, 83333, 83333, 83333].map((h, j) => [rocks, h, 42 + j]),
    ]);
    expect(million.every((s) => s.size === 6)).toBe(true);
    expect(planStrengthShards(6).map((s) => [s.lineUp, s.hands, s.seed])).toEqual([
      [stations, 2, 42],
      [maniacs, 2, 42],
      [rocks, 2, 42],
    ]);
    expect(planStrengthShards(1_000_000_000).reduce((sum, s) => sum + s.hands, 0)).toBe(
      1_000_000_000,
    );
    for (const bad of [5, 6.5, 1_000_000_001, Number.NaN]) {
      expect(() => planStrengthShards(bad)).toThrow(
        new RangeError('Total hands must be a whole number from 6 to 1000000000'),
      );
    }
    expect(shardArgs(million[5] as Shard)).toEqual([
      ...['--hands', '83333', '--seed', '43', '--size', '6'],
      ...['--lineup', maniacs],
    ]);

    // A real strength shard's report is read like any other shard's.
    const shard = planStrengthShards(6)[2] as Shard;
    const result = readShard(shard, cliRun(shard));
    expect(result.problem).toBeNull();
    expect(result.passed).toBe(true);
    expect(parseBotRows(result.run.stdout).map((row) => row.style)).toContain('Rock');
  });

  it('report-only strength line-ups', () => {
    expect(REPORT_ONLY_LINE_UPS).toEqual(['tag,maniac,maniac,maniac,maniac,maniac']);
    for (const lineUp of REPORT_ONLY_LINE_UPS) expect(STRENGTH_LINE_UPS).toContain(lineUp);
    expect(MILLION_USAGE).toContain(
      'against the Calling stations and the Rocks; the Maniac table is reported only (REQ-030.2)',
    );
    expect(MILLION_USAGE).not.toContain('at every table\n');
  });

  it('--games parsing and the game shard plan', async () => {
    const run = (hands: number) => ({
      kind: 'run',
      hands,
      lineUps: false,
      strength: false,
      games: true,
    });
    expect(parseMillionArgs(['--games'])).toEqual(run(1_000_000));
    expect(parseMillionArgs(['--games', '--hands', '54'])).toEqual(run(54));
    expect(parseMillionArgs(['--hands', '1000000000', '--games'])).toEqual(run(1_000_000_000));
    expect(parseMillionArgs(['--lineups'])).toEqual({
      kind: 'run',
      hands: 1_000_000,
      lineUps: true,
      strength: false,
    });
    const error = (message: string) => ({ kind: 'error', message });
    for (const value of ['53', '0', '1000000001', '1e3']) {
      expect(parseMillionArgs(['--games', '--hands', value])).toEqual(
        error('Error: --hands must be a whole number from 54 to 1000000000 with --games.'),
      );
    }
    for (const [argv, message] of [
      [['--games', '--games'], 'Error: --games given more than once.'],
      [['--games', '--lineups'], 'Error: --games cannot be combined with --lineups.'],
      [['--strength', '--games'], 'Error: --games cannot be combined with --strength.'],
      [['--help', '--games'], 'Error: --help cannot be combined with other options.'],
    ] as const) {
      expect(parseMillionArgs([...argv])).toEqual(error(message));
    }
    const neverCalled: ShardRunner = () => {
      throw new Error('runner called');
    };
    let err = '';
    const code = await millionMain(
      ['--games', '--hands', '53'],
      { out: () => undefined, err: (t) => (err += t) },
      neverCalled,
      1,
    );
    expect(code).toBe(2);
    expect(err).toBe(
      `Error: --hands must be a whole number from 54 to 1000000000 with --games.\n${MILLION_USAGE}`,
    );

    const odd = planGameShards(55);
    expect(odd.map((shard) => shard.hands)).toEqual([2, ...Array<number>(53).fill(1)]);
    expect(planGameShards(1_000_000_000).reduce((sum, shard) => sum + shard.hands, 0)).toBe(
      1_000_000_000,
    );
    for (const bad of [53, 54.5, 1_000_000_001, Number.NaN]) {
      expect(() => planGameShards(bad)).toThrow(
        new RangeError('Total hands must be a whole number from 54 to 1000000000'),
      );
    }
    const million = planGameShards(1_000_000);
    expect(shardArgs(million[27] as Shard)).toEqual([
      ...['--hands', '18519', '--seed', '1000402', '--size', '2'],
      ...['--game', 'sng', '--lineup', 'mixed'],
    ]);
    expect(shardArgs(million[0] as Shard)).toEqual(
      shardArgs(planLineUpShards(1_000_000)[0] as Shard).map((arg) =>
        arg === '37038' ? '18519' : arg,
      ),
    );
    expect(MILLION_USAGE.split('\n')[0]).toBe(
      'Usage: npm run playtest:million -- [--hands <9-1000000000>] [--lineups | --strength | --games]',
    );
    expect(MILLION_USAGE).toContain(
      '\n--games: cash and sit-and-go hands, half each (cash gets the odd hand), over line-ups mixed, tough and soft at table sizes 2 to 10, one shard per game type, line-up and size (54 or more hands); each sit-and-go shard checks 1500 starting chips, the level for each hand number, no refilled seat and one player holding all the chips at the end\n',
    );

    // A real sit-and-go shard passes; a cash shard's report never reads as a sit-and-go shard's.
    const sng = planGameShards(54)[30] as Shard;
    const result = readShard(sng, cliRun(sng));
    expect(result).toMatchObject({ passed: true, problem: null, handsPlayed: 1 });
    expect(result.sitAndGos).toEqual({ started: 1, finished: 0, problems: 0 });
    const cash = planGameShards(54)[3] as Shard;
    const cashRun = cliRun(cash);
    expect(readShard(cash, cashRun).sitAndGos).toBeUndefined();
    expect(readShard({ ...cash, game: 'sng' }, cashRun).problem).toBe(
      'report does not match the shard plan',
    );
  });

  it('parseBotRows rebuilds tallies from Bot rows', () => {
    const rows = parseBotRows(
      [
        'Bot: User, TAG, seat 1, 100000 hands, 5.54 BB/100, 95% CI 5.03 to 6.04',
        'Bot: Jay, Rock, seat 3, 1 hands, -50.00 BB/100, 95% CI n/a',
        'Bot: Ava, Joker, seat 2, 10 hands, 1.00 BB/100, 95% CI 0.00 to 2.00',
        'Bot: Ava, Rock, seat 2, 10 hands, 1.0 BB/100, 95% CI 0.00 to 2.00',
        ' Bot: Ava, Rock, seat 2, 10 hands, 1.00 BB/100, 95% CI 0.00 to 2.00',
        'Bot: Ava, Rock, seat 2, 10 hands, 1.00 BB/100, 95% CI 0.00 to 2.00 extra',
        'Hands played: 100000',
      ].join('\n'),
    );
    expect(rows).toHaveLength(2);
    const [tag, rock] = rows;
    const sd = ((6.04 - 5.03) / 2) * (Math.sqrt(100_000) / 1.96);
    expect(tag?.style).toBe('TAG');
    expect(tag?.hands).toBe(100_000);
    expect(tag?.tally.hands).toBe(100_000);
    expect(tag?.tally.mean).toBe(5.54);
    expect(tag?.tally.m2).toBeCloseTo(sd * sd * 99_999, 6);
    expect(rock).toEqual({ style: 'Rock', hands: 1, tally: { hands: 1, mean: -50, m2: 0 } });
  });
});
