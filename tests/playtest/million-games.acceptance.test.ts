import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import type { Violation } from '../../src/engine/invariants';
import { main } from '../../src/playtest/cli';
import type { PlaytestSeams } from '../../src/playtest/runner';
import {
  millionMain,
  planGameShards,
  readShard,
  shardArgs,
  type Shard,
  type ShardRunner,
} from '../../src/playtest/shards';
import { REPO_ROOT, sandboxEnv } from '../support/sandbox';

const TEST_TIMEOUT_MS = 120_000;
const SIZES = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const PRESETS = ['mixed', 'tough', 'soft'] as const;
const SNG_LINE =
  /^Sit-and-gos: ([0-9]+) started, ([0-9]+) ended with one player holding all the chips, ([0-9]+) structure problems$/;

interface Run {
  status: number | null;
  /** stdout without npm's `> name@version script` header lines. */
  stdout: string;
  stderr: string;
}

function npmRun(script: string, args: string[]): Run {
  const result = spawnSync('npm', ['run', script, '--', ...args], {
    cwd: REPO_ROOT,
    env: sandboxEnv(),
    encoding: 'utf8',
    timeout: TEST_TIMEOUT_MS,
  });
  const lines = result.stdout.split('\n');
  const start = lines.findIndex((line) => line !== '' && !line.startsWith('>'));
  return {
    status: result.status,
    stdout: start < 0 ? '' : lines.slice(start).join('\n'),
    stderr: result.stderr,
  };
}

/** Runs `main` in-process on `argv`. */
function runMain(argv: string[], seams?: PlaytestSeams) {
  let stdout = '';
  let stderr = '';
  const io = { out: (t: string) => (stdout += t), err: (t: string) => (stderr += t) };
  const code = main(argv, io, seams);
  return { code, stdout, stderr };
}

/** A runner that builds each shard's report in-process with `main`, with the given seams per shard index. */
function inProcessRunner(seamsFor: (shard: Shard) => PlaytestSeams | undefined): ShardRunner {
  return (shard) => Promise.resolve(runMain(shardArgs(shard), seamsFor(shard)));
}

/** The lines of a shard's section: after its `Shard i of 54:` header, before the next header or the combined report. */
function shardSection(report: string, index: number): string {
  const start = report.indexOf(`Shard ${index} of 54: `);
  const body = report.indexOf('\n', start) + 1;
  const end =
    index < 54 ? report.indexOf(`Shard ${index + 1} of 54: `) : report.indexOf('Combined report\n');
  return report.slice(body, end);
}

const handsLine = (game: string, preset: string, hands: number) =>
  `Hands for ${game} line-up ${preset}: ${SIZES.map((size) => `size ${size} ${hands}`).join(', ')}`;

const expectedHeaders = (hands: number) =>
  (['cash', 'sng'] as const).flatMap((game, g) =>
    PRESETS.flatMap((preset, p) =>
      SIZES.map(
        (size, i) =>
          `Shard ${27 * g + 9 * p + i + 1} of 54: npm run playtest -- --hands ${hands} --seed ${1_000_000 + 100 * (p + 1 + 3 * g) + size} --size ${size}${game === 'sng' ? ' --game sng' : ''} --lineup ${preset}`,
      ),
    ),
  );

async function capture(argv: string[], runner: ShardRunner) {
  let out = '';
  let err = '';
  const code = await millionMain(
    argv,
    { out: (t) => (out += t), err: (t) => (err += t) },
    runner,
    4,
  );
  return { code, out, err };
}

describe('Million-hand cash and sit-and-go playtest', () => {
  it(
    'an on-demand run plays cash and sit-and-go hands with Mixed, Tough and Soft at every table size 2 to 10 and reports zero violations',
    () => {
      const plan = planGameShards(1_000_000);
      expect(plan.map((s) => s.index)).toEqual(Array.from({ length: 54 }, (_, i) => i + 1));
      expect(plan.map((s) => s.game ?? 'cash')).toEqual([
        ...Array<string>(27).fill('cash'),
        ...Array<string>(27).fill('sng'),
      ]);
      const half = PRESETS.flatMap((p) => Array<string>(9).fill(p));
      expect(plan.map((s) => s.lineUp)).toEqual([...half, ...half]);
      expect(plan.map((s) => s.size)).toEqual(Array<number[]>(6).fill(SIZES).flat());
      const halfHands = [...Array<number>(14).fill(18519), ...Array<number>(13).fill(18518)];
      expect(plan.map((s) => s.hands)).toEqual([...halfHands, ...halfHands]);
      expect(plan.reduce((sum, s) => sum + s.hands, 0)).toBe(1_000_000);
      expect(plan.map((s) => s.seed)).toEqual(
        [0, 1, 2, 3, 4, 5].flatMap((p) => SIZES.map((size) => 1_000_000 + 100 * (p + 1) + size)),
      );
      expect(plan[27]?.seed).toBe(1000402);
      expect(plan[53]?.seed).toBe(1000610);

      const run = npmRun('playtest:million', ['--games', '--hands', '540']);
      expect(run.status).toBe(0);
      const lines = run.stdout.split('\n');
      expect(lines.filter((line) => /^Shard [0-9]+ of 54: /.test(line))).toEqual(
        expectedHeaders(10),
      );
      for (let index = 1; index <= 54; index++) {
        const section = shardSection(run.stdout, index).split('\n');
        expect(section).toContain('Invariant violations: 0');
        if (index > 27) {
          const size = SIZES[(index - 28) % 9] as number;
          expect(
            section.some((line) =>
              line.startsWith(
                `Table: ${size} players, sit-and-go 20/40 (blinds 10/20), 1500 chips each, `,
              ),
            ),
          ).toBe(true);
          const sng = section.filter((line) => SNG_LINE.test(line));
          expect(sng).toHaveLength(1);
          expect(sng[0]).toMatch(/, 0 structure problems$/);
        }
      }
      const combined = lines.slice(lines.indexOf('Combined report'));
      expect(combined.slice(0, 10)).toEqual([
        'Combined report',
        'Shards passed: 54 of 54',
        'Hands played: 540',
        'Hands by game type: cash 270, sit-and-go 270',
        ...PRESETS.map((preset) => handsLine('cash', preset, 10)),
        ...PRESETS.map((preset) => handsLine('sit-and-go', preset, 10)),
      ]);
      expect(combined[10]).toMatch(
        /^Sit-and-gos: [0-9]+ started, [0-9]+ ended with one player holding all the chips, 0 structure problems$/,
      );
      expect(combined.slice(11)).toEqual([
        'Invariant violations: 0',
        'Violations by invariant: chips 0, legal-action 0, bet-cap 0, pot-eligibility 0, cards 0',
        'Result: PASS',
        '',
      ]);

      const workflow = readFileSync(
        join(REPO_ROOT, '.github/workflows/million-lineups.yml'),
        'utf8',
      );
      expect(workflow).toContain('\non:\n  workflow_dispatch:\n\n');
      expect(workflow).not.toMatch(/^\s*(schedule|push|pull_request|workflow_run):/m);
      expect([...workflow.matchAll(/^\s+run: (.+)$/gm)].map((match) => match[1])).toEqual([
        'npm run playtest:million -- --games',
      ]);
      expect([...workflow.matchAll(/^\s*timeout-minutes: ([0-9]+)$/gm)].map((m) => m[1])).toEqual([
        '30',
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'sit-and-go shards check 1,500 chips, the level for each hand, no refilled seat and one winner, and a structure problem fails the run',
    async () => {
      const shard = runMain([
        '--hands',
        '300',
        '--seed',
        '1000402',
        '--size',
        '2',
        '--game',
        'sng',
        '--lineup',
        'mixed',
      ]);
      expect(shard.code).toBe(0);
      const lines = shard.stdout.split('\n');
      const at = lines.findIndex((line) => SNG_LINE.test(line));
      expect(lines.filter((line) => SNG_LINE.test(line))).toHaveLength(1);
      expect(lines[at - 1]).toBe('Invariant violations: 0');
      const match = SNG_LINE.exec(lines[at] as string);
      expect(Number(match?.[2])).toBeGreaterThanOrEqual(3);
      expect(match?.[3]).toBe('0');

      const honest = inProcessRunner(() => undefined);
      const broken: ShardRunner = async (s) => {
        const run = await honest(s);
        if (s.index !== 30) return run;
        return {
          ...run,
          code: 1,
          stdout: run.stdout.replace(/, 0 structure problems\n/, ', 2 structure problems\n'),
        };
      };
      const result = await capture(['--games', '--hands', '540'], broken);
      expect(result.code).toBe(1);
      const out = result.out.split('\n');
      expect(out).toContain('Shards passed: 53 of 54');
      const combined = out.slice(out.indexOf('Combined report'));
      expect(combined.find((line) => SNG_LINE.test(line))).toMatch(/, 2 structure problems$/);
      expect(out).toContain('Result: FAIL');
      expect(shardSection(result.out, 30)).not.toContain('Shard 30 failed:');

      const sngShard = planGameShards(540)[27] as Shard;
      const good = await honest(sngShard);
      expect(readShard(sngShard, good)).toMatchObject({ passed: true, problem: null });
      const missing = {
        ...good,
        stdout: good.stdout
          .split('\n')
          .filter((line) => !SNG_LINE.test(line))
          .join('\n'),
      };
      expect(readShard(sngShard, missing).problem).toBe('report does not match the shard plan');
      const hidden = {
        ...good,
        stdout: good.stdout.replace(/, 0 structure problems\n/, ', 1 structure problems\n'),
      };
      expect(readShard(sngShard, hidden).problem).toBe('report does not match the shard plan');
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'a violation injected into a sit-and-go hand fails the run and prints its replay code and action history',
    async () => {
      const forced: PlaytestSeams = {
        onAction: (): Violation[] => [{ invariant: 'chips', message: 'forced' }],
      };
      const { code, out, err } = await capture(
        ['--games', '--hands', '540'],
        inProcessRunner((shard) => (shard.index === 32 ? forced : undefined)),
      );
      expect(code).toBe(1);
      expect(err).toBe('');
      const lines = out.split('\n');
      expect(lines).toContain('Shards passed: 53 of 54');
      expect(lines).toContain(handsLine('sit-and-go', 'mixed', 10));
      expect(lines).toContain('Result: FAIL');
      const section = shardSection(out, 32).split('\n');
      expect(
        section.some((line) => line.startsWith('First violation: hand 1, player action 1 (')),
      ).toBe(true);
      const replay = section.find((line) => line.startsWith('Replay: '));
      const replayMatch =
        /^Replay: npm run playtest -- --replay-code ([0-9a-f]{32}) --size 6 --button 1 --game sng --lineup mixed --level 1$/.exec(
          replay ?? '',
        );
      expect(replayMatch).not.toBeNull();
      expect(section).toContain(`Hand 1: replay code ${replayMatch?.[1]}, button seat 1`);
      expect(section.some((line) => line.startsWith('Preflop: '))).toBe(true);
    },
    TEST_TIMEOUT_MS,
  );
});
