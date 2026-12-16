import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CPU_LINE_PREFIX,
  parseCpuMs,
  runtimeFailure,
  runtimeRatio,
  runtimeRatioLimit,
  runtimeReport,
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

  it('reports both runtimes and the ratio', () => {
    expect(runtimeReport(timing(184_800, 181_800), timing(199_400, 196_100), 1.2)).toEqual([
      'Playtest runtime, 100,000-hand Mixed 6-max, seed 42:',
      'v1.1.0: 184.8 s CPU (181.8 s wall)',
      'current: 199.4 s CPU (196.1 s wall)',
      'Ratio current / v1.1.0 (CPU): 1.079 (limit 1.20)',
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
