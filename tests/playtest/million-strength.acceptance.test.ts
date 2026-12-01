import { describe, expect, it } from 'vitest';
import { main } from '../../src/playtest/cli';
import { runPlaytest } from '../../src/playtest/runner';
import {
  millionMain,
  poolStrength,
  readShard,
  shardArgs,
  STRENGTH_LINE_UPS,
  type Shard,
  type ShardRunner,
} from '../../src/playtest/shards';
import { addResult, newTally, winRateOfTally } from '../../src/playtest/winrate';

const [STATIONS, MANIACS, ROCKS] = STRENGTH_LINE_UPS as [string, string, string];

/** A valid shard report with the given Bot rows. */
const report = (shard: Shard, rows: readonly string[]) =>
  [
    'TLH Trainer playtest',
    `Options: ${shardArgs(shard).join(' ')}`,
    'Bot results: BB/100 = big bets won per 100 hands (big bet $8), with 95% confidence interval',
    ...rows,
    `Hands played: ${shard.hands}`,
    'Invariant violations: 0',
    'Bots replaced: 0',
    '',
  ].join('\n');

/** Rows for the j-th (0-based) shard of each line-up: the §5 worked example for Calling stations. */
function rowsFor(shard: Shard, maniacTag: string): string[] {
  const j = shard.seed - 42;
  if (shard.lineUp === STATIONS) {
    return [
      `Bot: User, TAG, seat 1, 100000 hands, ${j === 0 ? '4.00 BB/100, 95% CI 3.00 to 5.00' : '6.00 BB/100, 95% CI 5.00 to 7.00'}`,
      `Bot: Ava, Calling station, seat 2, 500000 hands, ${j === 0 ? '-1.00 BB/100, 95% CI -2.00 to 0.00' : '-1.20 BB/100, 95% CI -2.20 to -0.20'}`,
    ];
  }
  if (shard.lineUp === MANIACS) {
    return [
      `Bot: User, TAG, seat 1, 100000 hands, ${maniacTag}`,
      'Bot: Ava, Maniac, seat 2, 500000 hands, -0.10 BB/100, 95% CI -1.00 to 0.80',
    ];
  }
  return [
    'Bot: User, TAG, seat 1, 100000 hands, 5.54 BB/100, 95% CI 5.03 to 6.04',
    'Bot: Ava, Rock, seat 2, 500000 hands, -1.10 BB/100, 95% CI -1.40 to -0.80',
  ];
}

const fakeRunner =
  (maniacTag: string): ShardRunner =>
  (shard) =>
    Promise.resolve({ code: 0, stdout: report(shard, rowsFor(shard, maniacTag)), stderr: '' });

async function capture(argv: string[], runner: ShardRunner) {
  let out = '';
  let err = '';
  const code = await millionMain(
    argv,
    { out: (t) => (out += t), err: (t) => (err += t) },
    runner,
    2,
  );
  return { code, out, err };
}

describe('Million-tool TAG strength', () => {
  it("the combined report pools each style's BB/100 and CI across shards", async () => {
    const run = await capture(
      ['--strength', '--hands', '600000'],
      fakeRunner('3.00 BB/100, 95% CI 2.00 to 4.00'),
    );
    expect(run.err).toBe('');
    expect(run.out).toContain(
      'Plan: 600000 cash hands over TAG against five Calling stations, five Maniacs and five Rocks at table size 6 in 6 shards, seeds 42 up within each line-up\n',
    );
    for (const [i, list, seed] of [
      [1, STATIONS, 42],
      [2, STATIONS, 43],
      [3, MANIACS, 42],
      [4, MANIACS, 43],
      [5, ROCKS, 42],
      [6, ROCKS, 43],
    ] as const) {
      expect(run.out).toContain(
        `Shard ${i} of 6: npm run playtest -- --hands 100000 --seed ${seed} --size 6 --lineup ${list}\n`,
      );
    }
    const combined = run.out.slice(run.out.indexOf('Combined report\n'));
    expect(combined).toContain('Hands played: 600000\n');
    expect(combined).toContain(
      `Pooled for line-up ${STATIONS}: TAG, 200000 hands, 5.00 BB/100, 95% CI 4.29 to 5.71\n`,
    );
    expect(combined).toContain(
      `Pooled for line-up ${STATIONS}: Calling station, 1000000 hands, -1.10 BB/100, 95% CI -1.81 to -0.39\n`,
    );
    expect(combined).toContain(
      `Pooled for line-up ${ROCKS}: TAG, 200000 hands, 5.54 BB/100, 95% CI 5.18 to 5.90\n`,
    );
    const verdicts = combined.split('\n').filter((line) => line.startsWith('TAG strength'));
    expect(verdicts).toEqual([
      `TAG strength for line-up ${STATIONS}: lower 95% bound 4.29 BB/100, PASS`,
      `TAG strength for line-up ${MANIACS}: lower 95% bound 2.29 BB/100, REPORTED (REQ-030.2: no pass bar)`,
      `TAG strength for line-up ${ROCKS}: lower 95% bound 5.18 BB/100, PASS`,
    ]);
    expect(combined.endsWith('Result: PASS\n')).toBe(true);
    expect(run.code).toBe(0);
  });

  it("pooling matches an exact tally of the shards' hands", () => {
    const seatStyles = ['Rock', 'Rock', 'Rock', 'Rock', 'Rock'] as const;
    const exact = newTally();
    const results = [42, 43].map((seed, i) => {
      runPlaytest({ hands: 400, seed, size: 6, seatStyles }, (hand) => {
        const user = hand.final.players.find((p) => p.seat === 1);
        if (user !== undefined) addResult(exact, user.stack - user.startingStack);
      });
      const shard: Shard = {
        index: i + 1,
        size: 6,
        hands: 400,
        seed,
        lineUp: ROCKS as Shard['lineUp'],
      };
      let stdout = '';
      const code = main(shardArgs(shard), { out: (t) => (stdout += t), err: () => undefined });
      return readShard(shard, { code, stdout, stderr: '' });
    });
    expect(results.map((r) => r.problem)).toEqual([null, null]);
    const tag = poolStrength(results).find((row) => row.style === 'TAG');
    const want = winRateOfTally(exact, 8);
    expect(tag?.rate.hands).toBe(800);
    expect(want.hands).toBe(800);
    expect(Math.abs((tag?.rate.bbPer100 ?? NaN) - want.bbPer100)).toBeLessThanOrEqual(0.02);
    expect(Math.abs((tag?.rate.lower ?? NaN) - (want.lower ?? NaN))).toBeLessThanOrEqual(0.02);
    expect(Math.abs((tag?.rate.upper ?? NaN) - (want.upper ?? NaN))).toBeLessThanOrEqual(0.02);
  });

  it('a five-Maniac lower bound at or below 0 is reported and a crashed shard fails the run', async () => {
    const low = await capture(
      ['--strength', '--hands', '600000'],
      fakeRunner('0.50 BB/100, 95% CI -0.50 to 1.50'),
    );
    expect(low.out).toContain('Shards passed: 6 of 6\n');
    const verdicts = low.out.split('\n').filter((line) => line.startsWith('TAG strength'));
    expect(verdicts.map((line) => line.endsWith(', PASS'))).toEqual([true, false, true]);
    expect(verdicts[1]).toMatch(
      /^TAG strength for line-up tag,maniac,.*: lower 95% bound -0\.\d\d BB\/100, REPORTED \(REQ-030\.2: no pass bar\)$/,
    );
    expect(low.out.endsWith('Result: PASS\n')).toBe(true);
    expect(low.code).toBe(0);

    const good = fakeRunner('3.00 BB/100, 95% CI 2.00 to 4.00');
    const crashed = await capture(['--strength', '--hands', '6'], (shard) =>
      shard.lineUp === MANIACS
        ? Promise.resolve({ code: null, stdout: '', stderr: 'killed' })
        : good(shard),
    );
    expect(crashed.out).toContain('Shard 2 failed: stopped before finishing\n');
    expect(crashed.out).toContain(
      `TAG strength for line-up ${MANIACS}: lower 95% bound n/a BB/100, REPORTED (REQ-030.2: no pass bar)\n`,
    );
    expect(crashed.out).not.toContain(`Pooled for line-up ${MANIACS}:`);
    expect(crashed.out.endsWith('Result: FAIL\n')).toBe(true);
    expect(crashed.code).toBe(1);
  });
});
