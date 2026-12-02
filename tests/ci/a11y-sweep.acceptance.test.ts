import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT } from '../support/sandbox';

// TASK-13.11 SPEC-05: the accessibility sweep runs in the default `npm run e2e`, which every CI e2e job runs in
// both projects. Asserts on file text without parsers, like tests/ci/ci-shards.acceptance.test.ts.
const read = (path: string) => readFileSync(join(REPO_ROOT, path), 'utf8');
const SWEEP = 'e2e/a11y-sweep.spec.ts';
const GATES = ['TLH_SLOW_TESTS', 'test.skip', 'test.fixme', 'test.only', '.skip(', '.fixme('];

describe('TASK-13.11 accessibility sweep wiring', () => {
  it('the accessibility sweep runs in every CI e2e job', () => {
    const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> })
      .scripts;
    expect(scripts.e2e).toBe('playwright test');
    expect(scripts['e2e:slow'] ?? '').not.toContain('a11y-sweep');

    const config = read('playwright.config.ts');
    expect(config).toContain("testDir: './e2e'");
    expect(config).toContain("testMatch: '**/*.spec.ts'");
    expect(config).toContain("name: 'chromium'");
    expect(config).toContain("name: 'webkit'");

    const ci = read('.github/workflows/ci.yml');
    expect(ci).toContain('project: [chromium, webkit]');
    expect(ci).toContain(
      'run: npm run e2e -- --project=${{ matrix.project }} --shard=${{ matrix.shard }}/2',
    );

    expect(existsSync(join(REPO_ROOT, SWEEP))).toBe(true);
    const sweep = read(SWEEP);
    for (const gate of GATES) expect(sweep, gate).not.toContain(gate);
  });
});
