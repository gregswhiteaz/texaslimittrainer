import { describe, expect, it } from 'vitest';
import {
  millionMain,
  shardArgs,
  STRENGTH_LINE_UPS,
  type Shard,
  type ShardRunner,
} from '../../src/playtest/shards';

const [STATIONS, MANIACS] = STRENGTH_LINE_UPS as [string, string, string];
const REPORTED = 'REPORTED (REQ-030.2: no pass bar)';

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

interface TagRows {
  readonly stations: string;
  readonly maniacs: string;
  readonly rocks: string;
}

const GOOD: TagRows = {
  stations: '5.00 BB/100, 95% CI 4.00 to 6.00',
  maniacs: '-3.85 BB/100, 95% CI -5.08 to -2.61',
  rocks: '5.54 BB/100, 95% CI 5.03 to 6.04',
};

/** Every shard of a line-up reports the same TAG row, so the pooled bound sits close to the shard bound. */
function rowsFor(shard: Shard, tag: TagRows): string[] {
  if (shard.lineUp === STATIONS) {
    return [
      `Bot: User, TAG, seat 1, 100000 hands, ${tag.stations}`,
      'Bot: Ava, Calling station, seat 2, 500000 hands, -1.00 BB/100, 95% CI -2.00 to 0.00',
    ];
  }
  if (shard.lineUp === MANIACS) {
    return [
      `Bot: User, TAG, seat 1, 100000 hands, ${tag.maniacs}`,
      'Bot: Ava, Maniac, seat 2, 500000 hands, 0.80 BB/100, 95% CI -0.10 to 1.70',
    ];
  }
  return [
    `Bot: User, TAG, seat 1, 100000 hands, ${tag.rocks}`,
    'Bot: Ava, Rock, seat 2, 500000 hands, -1.10 BB/100, 95% CI -1.40 to -0.80',
  ];
}

const fakeRunner =
  (tag: TagRows): ShardRunner =>
  (shard) =>
    Promise.resolve({ code: 0, stdout: report(shard, rowsFor(shard, tag)), stderr: '' });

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

const verdictsOf = (out: string) =>
  out.split('\n').filter((line) => line.startsWith('TAG strength'));

describe('Five-Maniac strength report (REQ-030.2 revised)', () => {
  it('the five-Maniac verdict is reported and does not fail the run', async () => {
    const run = await capture(['--strength', '--hands', '600000'], fakeRunner(GOOD));
    expect(run.err).toBe('');
    const verdicts = verdictsOf(run.out);
    expect(verdicts).toHaveLength(3);
    expect(verdicts[0]).toMatch(/^TAG strength for line-up tag,calling-station,.*, PASS$/);
    const maniac =
      /^TAG strength for line-up (\S+): lower 95% bound (-?\d+\.\d\d) BB\/100, (.*)$/.exec(
        verdicts[1] ?? '',
      );
    expect(maniac?.[1]).toBe(MANIACS);
    expect(Number(maniac?.[2])).toBeLessThan(0);
    expect(maniac?.[3]).toBe(REPORTED);
    expect(verdicts[2]).toMatch(/^TAG strength for line-up tag,rock,.*, PASS$/);
    expect(run.out).toContain(`Pooled for line-up ${MANIACS}: TAG, 200000 hands, -3.85 BB/100`);
    expect(run.out.endsWith('Result: PASS\n')).toBe(true);
    expect(run.code).toBe(0);

    const high = await capture(
      ['--strength', '--hands', '600000'],
      fakeRunner({ ...GOOD, maniacs: '3.00 BB/100, 95% CI 2.00 to 4.00' }),
    );
    const highManiac = verdictsOf(high.out)[1];
    expect(highManiac).toMatch(
      /lower 95% bound 2\.\d\d BB\/100, REPORTED \(REQ-030\.2: no pass bar\)$/,
    );
    expect(highManiac).not.toContain('PASS');
    expect(high.out.endsWith('Result: PASS\n')).toBe(true);
    expect(high.code).toBe(0);
  });

  it('a failing Stations or Rocks bound or a crashed shard still fails the run', async () => {
    for (const [index, tag] of [
      [0, { ...GOOD, stations: '0.50 BB/100, 95% CI -0.50 to 1.50' }],
      [2, { ...GOOD, rocks: '0.50 BB/100, 95% CI -0.50 to 1.50' }],
    ] as const) {
      const run = await capture(['--strength', '--hands', '600000'], fakeRunner(tag));
      expect(run.out).toContain('Shards passed: 6 of 6\n');
      const verdicts = verdictsOf(run.out);
      expect(verdicts[index]).toMatch(/lower 95% bound -0\.\d\d BB\/100, FAIL$/);
      expect(verdicts[1]?.endsWith(`, ${REPORTED}`)).toBe(true);
      expect(run.out.endsWith('Result: FAIL\n')).toBe(true);
      expect(run.code).toBe(1);
    }

    const good = fakeRunner(GOOD);
    const crashed = await capture(['--strength', '--hands', '6'], (shard) =>
      shard.lineUp === MANIACS
        ? Promise.resolve({ code: null, stdout: '', stderr: 'killed' })
        : good(shard),
    );
    expect(crashed.out).toContain('Shard 2 failed: stopped before finishing\n');
    expect(crashed.out).toContain(
      `TAG strength for line-up ${MANIACS}: lower 95% bound n/a BB/100, ${REPORTED}\n`,
    );
    expect(crashed.out.endsWith('Result: FAIL\n')).toBe(true);
    expect(crashed.code).toBe(1);
  });
});
