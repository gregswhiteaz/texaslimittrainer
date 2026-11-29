import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT, sandboxEnv } from '../support/sandbox';

const SLOW = process.env.TLH_SLOW_TESTS === '1';
const RUN_TIMEOUT_MS = 1_800_000;
const TAG_ROW =
  /^Bot: User, TAG, seat 1, 100000 hands, (-?\d+\.\d\d) BB\/100, 95% CI (-?\d+\.\d\d) to (-?\d+\.\d\d)$/m;
/** The two REQ-030 tables this story must pass; the five-Maniac table is TASK-6.32's. */
const LISTS = {
  stations: 'tag,calling-station,calling-station,calling-station,calling-station,calling-station',
  rocks: 'tag,rock,rock,rock,rock,rock',
} as const;

interface Run {
  status: number | null;
  stdout: string;
}

function playtest(list: string): Promise<Run> {
  const args = ['--hands', '100000', '--size', '6', '--seed', '42', '--lineup', list];
  return new Promise((resolve) => {
    execFile(
      'npm',
      ['run', 'playtest', '--', ...args],
      { cwd: REPO_ROOT, env: sandboxEnv(), encoding: 'utf8', timeout: RUN_TIMEOUT_MS },
      (error, stdout) => {
        const code = error === null ? 0 : typeof error.code === 'number' ? error.code : null;
        resolve({ status: code, stdout });
      },
    );
  });
}

// Both runs start together on import, so they play concurrently.
const runs = SLOW
  ? { stations: playtest(LISTS.stations), rocks: playtest(LISTS.rocks) }
  : undefined;

async function expectTagWins(key: keyof typeof LISTS) {
  const run = await (runs as NonNullable<typeof runs>)[key];
  expect(run.status).toBe(0);
  expect(run.stdout).toContain('Hands played: 100000\n');
  expect(run.stdout).toContain('Invariant violations: 0\n');
  const row = TAG_ROW.exec(run.stdout);
  expect(row).not.toBeNull();
  expect(Number(row?.[2])).toBeGreaterThan(0);
}

describe('TAG strength at seed 42 over 100,000 6-max hands', () => {
  it.runIf(SLOW)(
    "TAG's lower 95% bound is above 0 against five Calling stations",
    () => expectTagWins('stations'),
    RUN_TIMEOUT_MS,
  );

  it.runIf(SLOW)(
    "TAG's lower 95% bound is above 0 against five Rocks",
    () => expectTagWins('rocks'),
    RUN_TIMEOUT_MS,
  );

  it('the strength runs are opt-in and listed in test:slow', () => {
    const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts['test:slow']?.split(' ')).toContain(
      'tests/playtest/tag-strength.acceptance.test.ts',
    );
    expect(pkg.scripts['test:slow']?.startsWith('TLH_SLOW_TESTS=1 ')).toBe(true);
    expect(pkg.scripts.test?.includes('TLH_SLOW_TESTS')).toBe(false);
    expect(Object.values(LISTS).some((list) => list.includes('maniac'))).toBe(false);
    expect(runs === undefined).toBe(!SLOW);
  });
});
