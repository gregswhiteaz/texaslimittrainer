import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ABBA_ORDER,
  BASELINE_TAG,
  minCpuMs,
  runAbba,
  runtimeFailure,
  runtimeRatio,
  runtimeRatioLimit,
  runtimeReport,
  timePlaytest,
  withWorktree,
  type PlaytestTiming,
} from '../support/playtest-runtime';
import { REPO_ROOT } from '../support/sandbox';

const SLOW = process.env.TLH_SLOW_TESTS === '1';
const THIS_FILE = 'tests/playtest/runtime-vs-v110.acceptance.test.ts';
const COMPARISON_TIMEOUT_MS = 3_600_000;
const CLEANUP_TIMEOUT_MS = 120_000;

function worktreePaths(): string[] {
  const list = spawnSync('git', ['worktree', 'list', '--porcelain'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  expect(list.status).toBe(0);
  return list.stdout
    .split('\n')
    .filter((line) => line.startsWith('worktree '))
    .map((line) => line.slice('worktree '.length));
}

function expectCleanRun(timing: PlaytestTiming): void {
  expect(timing.status).toBe(0);
  const lines = timing.stdout.split('\n');
  expect(lines).toContain('Hands played: 100000');
  expect(lines).toContain('Invariant violations: 0');
}

describe.runIf(SLOW)('REQ-117.3 playtest runtime vs v1.1.0', () => {
  it(
    'AC#2 the 100,000-hand Mixed 6-max playtest takes at most 20% longer than v1.1.0',
    () => {
      const limit = runtimeRatioLimit(process.env);
      let worktree = '';
      const runs = withWorktree(BASELINE_TAG, (dir) => {
        worktree = dir;
        return runAbba((build) => timePlaytest(build === 'baseline' ? dir : REPO_ROOT));
      });
      expect(existsSync(worktree)).toBe(false);
      expect(worktreePaths().some((path) => path.endsWith(worktree))).toBe(false);
      expect(runs.map((run) => run.build)).toEqual(ABBA_ORDER);
      for (const run of runs) expectCleanRun(run);
      console.log(runtimeReport(runs, limit).join('\n'));
      const ratio = runtimeRatio(minCpuMs(runs, 'baseline'), minCpuMs(runs, 'current'));
      expect(runtimeFailure(ratio, limit)).toBeNull();
    },
    COMPARISON_TIMEOUT_MS,
  );

  it(
    'the baseline worktree is removed when the run fails',
    () => {
      let worktree = '';
      expect(() =>
        withWorktree('HEAD', (dir) => {
          worktree = dir;
          expect(existsSync(join(dir, 'package.json'))).toBe(true);
          throw new Error('boom');
        }),
      ).toThrow('boom');
      expect(worktree).not.toBe('');
      expect(existsSync(worktree)).toBe(false);
      expect(worktreePaths().some((path) => path.endsWith(worktree))).toBe(false);

      let called = false;
      expect(() =>
        withWorktree('no-such-tag-xyz', () => {
          called = true;
        }),
      ).toThrow(/^git worktree add no-such-tag-xyz failed/);
      expect(called).toBe(false);
    },
    CLEANUP_TIMEOUT_MS,
  );
});

describe('REQ-117.4 runtime comparison is opt-in', () => {
  it('AC#3 the runtime comparison runs only under test:slow', () => {
    expect(SLOW).toBe(process.env.TLH_SLOW_TESTS === '1');
    expect(readFileSync(join(REPO_ROOT, THIS_FILE), 'utf8')).toContain(
      "describe.runIf(SLOW)('REQ-117.3 playtest runtime vs v1.1.0'",
    );
    const { scripts } = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    const slow = scripts['test:slow'] ?? '';
    expect(slow.startsWith('TLH_SLOW_TESTS=1 ')).toBe(true);
    const [parallel, alone, ...rest] = slow.split(' && ');
    expect(rest).toEqual([]);
    expect(parallel?.split(' ')).not.toContain(THIS_FILE);
    expect(alone).toBe(`TLH_SLOW_TESTS=1 vitest run ${THIS_FILE}`);
    expect(
      Object.entries(scripts)
        .filter(([name]) => name !== 'test:slow')
        .some(([, command]) => command.includes(THIS_FILE)),
    ).toBe(false);
  });
});
