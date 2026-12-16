import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ABBA_ORDER,
  CPU_LINE_PREFIX,
  minCpuMs,
  parseCpuMs,
  runAbba,
  runtimeFailure,
  runtimeRatio,
  runtimeRatioLimit,
  runtimeReport,
  type Build,
  type BuildTiming,
  type PlaytestTiming,
} from './playtest-runtime';
import { REPO_ROOT } from './sandbox';

const timing = (cpuMs: number, wallMs: number): PlaytestTiming => ({
  cpuMs,
  wallMs,
  stdout: '',
  status: 0,
});

describe('runtime ratio helpers', () => {
  it('computes the CPU ratio and rejects non-positive or non-finite times', () => {
    expect(runtimeRatio(184_800, 199_400)).toBeCloseTo(1.079, 3);
    expect(() => runtimeRatio(0, 1)).toThrow(RangeError);
    expect(() => runtimeRatio(1, Number.NaN)).toThrow(RangeError);
    expect(() => runtimeRatio(-5, 1)).toThrow(RangeError);
  });

  it('fails only above the limit', () => {
    expect(runtimeFailure(1.2, 1.2)).toBeNull();
    expect(runtimeFailure(1.25, 1.2)).toBe('Runtime ratio 1.250 > 1.20 (current / v1.1.0, CPU)');
    expect(runtimeFailure(1.2001, 1.2)).toBe('Runtime ratio 1.200 > 1.20 (current / v1.1.0, CPU)');
  });

  it('runs the builds in ABBA order', () => {
    const calls: Build[] = [];
    const runs = runAbba((build) => {
      calls.push(build);
      return timing(calls.length * 1000, calls.length * 2000);
    });
    expect(calls).toEqual(['baseline', 'current', 'current', 'baseline']);
    expect(ABBA_ORDER).toEqual(calls);
    expect(runs.map((run) => [run.build, run.cpuMs, run.wallMs])).toEqual([
      ['baseline', 1000, 2000],
      ['current', 2000, 4000],
      ['current', 3000, 6000],
      ['baseline', 4000, 8000],
    ]);
  });

  it('takes the minimum CPU time of each build', () => {
    const runs: BuildTiming[] = [
      { build: 'baseline', ...timing(290_000, 1) },
      { build: 'current', ...timing(199_400, 1) },
      { build: 'current', ...timing(296_100, 1) },
      { build: 'baseline', ...timing(184_800, 1) },
    ];
    expect(minCpuMs(runs, 'baseline')).toBe(184_800);
    expect(minCpuMs(runs, 'current')).toBe(199_400);
  });

  it('reports all four runs, both minimums and the ratio', () => {
    const runs: BuildTiming[] = [
      { build: 'baseline', ...timing(184_800, 181_800) },
      { build: 'current', ...timing(296_100, 342_500) },
      { build: 'current', ...timing(199_400, 196_100) },
      { build: 'baseline', ...timing(286_400, 334_900) },
    ];
    expect(runtimeReport(runs, 1.2)).toEqual([
      'Playtest runtime, 100,000-hand Mixed 6-max, seed 42 (ABBA order):',
      'Run 1 v1.1.0: 184.8 s CPU (181.8 s wall)',
      'Run 2 current: 296.1 s CPU (342.5 s wall)',
      'Run 3 current: 199.4 s CPU (196.1 s wall)',
      'Run 4 v1.1.0: 286.4 s CPU (334.9 s wall)',
      'Minimum v1.1.0: 184.8 s CPU',
      'Minimum current: 199.4 s CPU',
      'Ratio min current / min v1.1.0 (CPU): 1.079 (limit 1.20)',
    ]);
  });

  it('reads the ratio limit from the environment strictly', () => {
    expect(runtimeRatioLimit({})).toBe(1.2);
    expect(runtimeRatioLimit()).toBe(1.2);
    expect(runtimeRatioLimit({ PLAYTEST_RUNTIME_RATIO_LIMIT: '1.5' })).toBe(1.5);
    for (const bad of ['0', '', 'abc', '-1']) {
      expect(() => runtimeRatioLimit({ PLAYTEST_RUNTIME_RATIO_LIMIT: bad })).toThrow(
        new RangeError(`PLAYTEST_RUNTIME_RATIO_LIMIT must be a positive number, got "${bad}"`),
      );
    }
  });

  it('parses the last CPU line from stderr', () => {
    expect(parseCpuMs('noise\nTLH playtest CPU ms: 1234.5\n')).toBe(1234.5);
    expect(parseCpuMs('TLH playtest CPU ms: 1\nTLH playtest CPU ms: 2\n')).toBe(2);
    expect(() => parseCpuMs('noise\n')).toThrow(RangeError);
    expect(() => parseCpuMs('TLH playtest CPU ms: abc\n')).toThrow(RangeError);
  });

  it('the preload writes the line parseCpuMs reads', () => {
    const preload = readFileSync(join(REPO_ROOT, 'tests/support/playtest-cpu-report.ts'), 'utf8');
    expect(preload).toContain(`writeSync(2, \`${CPU_LINE_PREFIX}\${`);
  });
});
