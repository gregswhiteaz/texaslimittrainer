import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { REPO_ROOT, sandboxEnv } from './sandbox';

// REQ-117.3 (TASK-16.13): the 100,000-hand Mixed 6-max playtest on the current build vs tag v1.1.0.
export const BASELINE_TAG = 'v1.1.0';
export const RUNTIME_RATIO_LIMIT = 1.2;
export const RUNTIME_PLAYTEST_ARGS = [
  '--hands',
  '100000',
  '--seed',
  '42',
  '--size',
  '6',
  '--lineup',
  'mixed',
];
export const PLAYTEST_TIMEOUT_MS = 900_000;
/** Must match the line tests/support/playtest-cpu-report.ts writes. */
export const CPU_LINE_PREFIX = 'TLH playtest CPU ms: ';

const CPU_REPORT = join(REPO_ROOT, 'tests/support/playtest-cpu-report.ts');
const STDERR_TAIL_LINES = 20;

export interface PlaytestTiming {
  cpuMs: number;
  wallMs: number;
  stdout: string;
  status: number | null;
}

/** env.PLAYTEST_RUNTIME_RATIO_LIMIT or RUNTIME_RATIO_LIMIT; RangeError unless finite > 0. */
export function runtimeRatioLimit(env: Record<string, string | undefined> = {}): number {
  const raw = env.PLAYTEST_RUNTIME_RATIO_LIMIT;
  if (raw === undefined) return RUNTIME_RATIO_LIMIT;
  const value = raw.trim() === '' ? Number.NaN : Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`PLAYTEST_RUNTIME_RATIO_LIMIT must be a positive number, got "${raw}"`);
  }
  return value;
}

/** currentCpuMs / baselineCpuMs; RangeError unless both finite > 0. */
export function runtimeRatio(baselineCpuMs: number, currentCpuMs: number): number {
  for (const ms of [baselineCpuMs, currentCpuMs]) {
    if (!Number.isFinite(ms) || ms <= 0) {
      throw new RangeError(`Runtime ratio needs positive CPU times, got ${ms}`);
    }
  }
  return currentCpuMs / baselineCpuMs;
}

const seconds = (ms: number): string => (ms / 1000).toFixed(1);

export type Build = 'baseline' | 'current';
/** ABBA: v1.1.0, current, current, v1.1.0, so a load spike in one half hits both builds. */
export const ABBA_ORDER: readonly Build[] = ['baseline', 'current', 'current', 'baseline'];

export interface BuildTiming extends PlaytestTiming {
  build: Build;
}

/** Calls time(build) once per entry of ABBA_ORDER, in that order. */
export function runAbba(time: (build: Build) => PlaytestTiming): BuildTiming[] {
  return ABBA_ORDER.map((build) => ({ build, ...time(build) }));
}

/** Smallest CPU time among the runs of one build. */
export function minCpuMs(runs: readonly BuildTiming[], build: Build): number {
  return Math.min(...runs.filter((run) => run.build === build).map((run) => run.cpuMs));
}

const buildLabel = (build: Build): string => (build === 'baseline' ? BASELINE_TAG : 'current');

export function runtimeReport(runs: readonly BuildTiming[], limit: number): string[] {
  const baseline = minCpuMs(runs, 'baseline');
  const current = minCpuMs(runs, 'current');
  return [
    'Playtest runtime, 100,000-hand Mixed 6-max, seed 42 (ABBA order):',
    ...runs.map(
      (run, i) =>
        `Run ${i + 1} ${buildLabel(run.build)}: ${seconds(run.cpuMs)} s CPU (${seconds(run.wallMs)} s wall)`,
    ),
    `Minimum ${BASELINE_TAG}: ${seconds(baseline)} s CPU`,
    `Minimum current: ${seconds(current)} s CPU`,
    `Ratio min current / min ${BASELINE_TAG} (CPU): ${runtimeRatio(baseline, current).toFixed(3)} (limit ${limit.toFixed(2)})`,
  ];
}

/** null when ratio <= limit, else "Runtime ratio <r.rrr> > <limit.toFixed(2)> (current / v1.1.0, CPU)". */
export function runtimeFailure(ratio: number, limit: number): string | null {
  if (ratio <= limit) return null;
  return `Runtime ratio ${ratio.toFixed(3)} > ${limit.toFixed(2)} (current / ${BASELINE_TAG}, CPU)`;
}

/** The number after the last CPU_LINE_PREFIX line in stderr; RangeError when absent or non-finite. */
export function parseCpuMs(stderr: string): number {
  const line = stderr
    .split('\n')
    .reverse()
    .find((l) => l.startsWith(CPU_LINE_PREFIX));
  const raw = line?.slice(CPU_LINE_PREFIX.length).trim() ?? '';
  const value = raw === '' ? Number.NaN : Number(raw);
  if (!Number.isFinite(value)) {
    throw new RangeError(
      `No "${CPU_LINE_PREFIX.trim()}" line with a number in the playtest's stderr`,
    );
  }
  return value;
}

function git(args: readonly string[]): SpawnSyncReturns<string> {
  return spawnSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8', env: sandboxEnv() });
}

/** git worktree prune; mkdtemp(tmpdir()/tlh-baseline-); git worktree add --detach <dir> <ref>; fn(dir); finally
 *  git worktree remove --force <dir>, rmSync(dir, recursive, force), git worktree prune. Rethrows fn's error;
 *  throws "git worktree add <ref> failed: <stderr>" when add fails (dir still removed). */
export function withWorktree<T>(ref: string, fn: (dir: string) => T): T {
  git(['worktree', 'prune']);
  const dir = mkdtempSync(join(tmpdir(), 'tlh-baseline-'));
  try {
    const added = git(['worktree', 'add', '--detach', dir, ref]);
    if (added.status !== 0) {
      throw new Error(`git worktree add ${ref} failed: ${added.stderr.trim()}`);
    }
    return fn(dir);
  } finally {
    git(['worktree', 'remove', '--force', dir]);
    rmSync(dir, { recursive: true, force: true });
    git(['worktree', 'prune']);
  }
}

/** Runs the playtest CLI in cwd with RUNTIME_PLAYTEST_ARGS under the CPU report preload. Throws (with the last
 *  stderr lines) on a spawn error, timeout or non-zero exit. */
export function timePlaytest(cwd: string): PlaytestTiming {
  const start = performance.now();
  const result = spawnSync(
    process.execPath,
    [
      '--import',
      CPU_REPORT,
      '--import',
      './tools/playtest/resolve-ts.js',
      'tools/playtest/main.ts',
      ...RUNTIME_PLAYTEST_ARGS,
    ],
    {
      cwd,
      encoding: 'utf8',
      env: sandboxEnv(),
      timeout: PLAYTEST_TIMEOUT_MS,
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  const wallMs = performance.now() - start;
  const stderr = result.stderr ?? '';
  if (result.error !== undefined || result.status !== 0) {
    const tail = stderr.trimEnd().split('\n').slice(-STDERR_TAIL_LINES).join('\n');
    throw new Error(
      `Playtest in ${cwd} failed (status ${result.status}, ${result.error?.message ?? 'no spawn error'}):\n${tail}`,
    );
  }
  return { cpuMs: parseCpuMs(stderr), wallMs, stdout: result.stdout, status: result.status };
}
