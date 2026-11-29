import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT } from '../support/sandbox';

const read = (name: string) => readFileSync(join(REPO_ROOT, name), 'utf8');
const workflow = read('.github/workflows/tag-strength.yml');
const ci = read('.github/workflows/ci.yml');

const pinned = (text: string, action: string) =>
  [...text.matchAll(new RegExp(`uses: (${action}@[0-9a-f]{40} # v[0-9.]+)$`, 'gm'))].map(
    (match) => match[1],
  );

describe('TAG-strength workflow', () => {
  it('the TAG-strength workflow runs the three strength tables on manual dispatch only', () => {
    expect(workflow).toContain('\non:\n  workflow_dispatch:\n\n');
    expect(workflow).not.toMatch(/^\s*(schedule|push|pull_request|workflow_run):/m);
    expect(workflow).toContain('\npermissions:\n  contents: read\n\n');

    const jobs = workflow.slice(workflow.indexOf('\njobs:\n'));
    expect([...jobs.matchAll(/^ {2}[a-z][a-z0-9_-]*:$/gm)].map((match) => match[0])).toEqual([
      '  tag-strength:',
    ]);
    expect(workflow).toContain('    runs-on: ubuntu-24.04\n');
    expect(
      [...workflow.matchAll(/^\s*timeout-minutes: ([0-9]+)$/gm)].map((match) => Number(match[1])),
    ).toEqual([90]);
    expect([...workflow.matchAll(/^\s+run: (.+)$/gm)].map((match) => match[1])).toEqual([
      'npm run playtest:million -- --strength',
    ]);
    expect(workflow).not.toMatch(/continue-on-error|\|\| *true|^\s*if:/m);

    for (const action of ['actions/checkout', 'actions/setup-node']) {
      const fromCi = pinned(ci, action);
      expect(fromCi.length).toBeGreaterThanOrEqual(1);
      expect(new Set(fromCi).size).toBe(1);
      expect(pinned(workflow, action)).toEqual([fromCi[0]]);
    }
    expect([...workflow.matchAll(/uses: /g)]).toHaveLength(2);
    expect(workflow).toContain('node-version-file: .nvmrc\n');

    const readme = read('README.md');
    expect(readme).toContain('tag-strength.yml');
    expect(readme).toContain('npm run playtest:million -- --strength');
    expect(readme).toContain('TASK-6.32');
  });
});
