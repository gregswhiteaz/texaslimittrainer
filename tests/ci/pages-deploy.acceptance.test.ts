import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ICONS } from '../../tools/pwa/app-icons';
import { installHeadTags } from '../../tools/pwa/install-plugin';
import { REPO_ROOT } from '../support/sandbox';

// TASK-1.18: reads ci.yml as text without a YAML parser, like tests/ci/ci-jobs.acceptance.test.ts.
const read = (file: string) => readFileSync(join(REPO_ROOT, file), 'utf8');
const ci = read('.github/workflows/ci.yml');
const PAGES_URL = 'https://gregswhiteaz.github.io/texaslimittrainer/';
const PIN = /^[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/;

interface Step {
  name: string;
  body: string;
}

interface Job {
  id: string;
  header: string;
  steps: Step[];
}

function jobsOf(workflow: string): Job[] {
  const section = workflow.slice(workflow.indexOf('\njobs:\n') + '\njobs:\n'.length);
  return section
    .split(/^(?= {2}[\w-]+:$)/m)
    .filter((text) => /^ {2}[\w-]+:$/m.test(text.split('\n')[0] ?? ''))
    .map((text) => {
      const id = /^ {2}([\w-]+):$/m.exec(text)?.[1] ?? '';
      const stepsAt = text.indexOf('\n    steps:\n');
      const header = stepsAt < 0 ? text : text.slice(0, stepsAt + 1);
      const steps = [...text.matchAll(/^ {6}- name: (.+)\n((?: {8}.*\n)*)/gm)].map((match) => ({
        name: match[1] ?? '',
        body: match[2] ?? '',
      }));
      return { id, header, steps };
    });
}

const jobs = jobsOf(ci);
const job = (id: string): Job => {
  const found = jobs.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`no job ${id}`);
  return found;
};
const headerValue = (j: Job, key: string) =>
  new RegExp(`^ {4}${key}: (.+)$`, 'm').exec(j.header)?.[1];
const runOf = (step: Step) => /^ {8}run: (.+)$/m.exec(step.body)?.[1];

/** The job's `if:` expression, on one line or folded with `>-`. */
function conditionOf(j: Job): string {
  const value = headerValue(j, 'if') ?? '';
  if (value !== '>-') return value;
  const folded = /^ {4}if: >-\n((?: {6}.+\n)+)/m.exec(j.header)?.[1] ?? '';
  return folded
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join(' ');
}

interface Context {
  event: string;
  ref: string;
  cancelled: boolean;
  results: Record<string, string>;
}

/** Evaluates a GitHub Actions `if:` expression over `context`, with `!` > `==`/`!=` > `&&` > `||`. */
function evaluate(expression: string, context: Context): boolean {
  const quote = (value: string) => `'${value}'`;
  const substituted = expression
    .replace(/\bgithub\.event_name\b/g, quote(context.event))
    .replace(/\bgithub\.ref\b/g, quote(context.ref))
    .replace(/\bcancelled\(\)/g, String(context.cancelled))
    .replace(/\bneeds\.([\w-]+)\.result\b/g, (_, id: string) => {
      const result = context.results[id];
      if (result === undefined) throw new Error(`unknown needs id ${id}`);
      return quote(result);
    });
  const tokens: string[] = [];
  const pattern = /\s*('[^']*'|true|false|==|!=|&&|\|\||!|\(|\))/y;
  let at = 0;
  while (at < substituted.trimEnd().length) {
    pattern.lastIndex = at;
    const match = pattern.exec(substituted);
    if (!match) throw new Error(`unexpected text at ${at}: ${substituted.slice(at)}`);
    tokens.push(match[1] ?? '');
    at = pattern.lastIndex;
  }

  type Value = string | boolean;
  let next = 0;
  const peek = () => tokens[next];
  const take = (expected?: string) => {
    const token = tokens[next++];
    if (token === undefined || (expected !== undefined && token !== expected)) {
      throw new Error(`expected ${expected ?? 'a token'}, got ${token}`);
    }
    return token;
  };
  const truthy = (value: Value) => value !== false && value !== '';
  const binary =
    (ops: string[], operand: () => Value, apply: (op: string, l: Value, r: Value) => Value) =>
    (): Value => {
      let left = operand();
      while (ops.includes(peek() ?? '')) left = apply(take(), left, operand());
      return left;
    };
  const primary = (): Value => {
    const token = take();
    if (token === '(') {
      const value = or();
      take(')');
      return value;
    }
    if (token === 'true' || token === 'false') return token === 'true';
    if (token.startsWith("'")) return token.slice(1, -1);
    throw new Error(`unexpected ${token}`);
  };
  const unary = (): Value => (peek() === '!' ? (take(), !truthy(unary())) : primary());
  const equality = binary(['==', '!='], unary, (op, l, r) => (op === '==' ? l === r : l !== r));
  const and = binary(['&&'], equality, (_, l, r) => truthy(l) && truthy(r));
  const or = binary(['||'], and, (_, l, r) => truthy(l) || truthy(r));
  const value = or();
  if (next !== tokens.length) throw new Error(`trailing tokens: ${tokens.slice(next).join(' ')}`);
  return truthy(value);
}

describe('GitHub Pages deploy (TASK-1.18)', () => {
  it('deploys to GitHub Pages only from a push to main after every check job succeeds', () => {
    const deploy = job('deploy');
    expect(jobs.at(-1)?.id).toBe('deploy');
    const others = jobs.filter((j) => j.id !== 'deploy').map((j) => j.id);
    expect(headerValue(deploy, 'needs')).toBe(`[${others.join(', ')}]`);
    expect(others).toEqual(['e2e', 'checks', 'coverage', 'sweeps', 'changes', 'tooling']);

    expect(ci).toContain("on:\n  push:\n  pull_request:\n  schedule:\n    - cron: '0 6 * * *'\n\n");
    expect(ci).not.toMatch(/^\s*(branches|branches-ignore|paths|paths-ignore|tags|tags-ignore):/m);
    expect(ci).not.toMatch(/workflow_dispatch|workflow_run/);

    const condition = conditionOf(deploy);
    const core = others.filter((id) => id !== 'tooling');
    const green = (tooling: string) => ({
      ...Object.fromEntries(core.map((id) => [id, 'success'])),
      tooling,
    });
    const skipped = Object.fromEntries(core.map((id) => [id, 'skipped']));
    const row = (label: string, over: Partial<Context>, expected = false) =>
      [
        label,
        {
          event: 'push',
          ref: 'refs/heads/main',
          cancelled: false,
          results: green('success'),
          ...over,
        },
        expected,
      ] as const;
    const rows = [
      row('1 all green', {}, true),
      row('2 tooling skipped', { results: green('skipped') }, true),
      ...core.flatMap((id) =>
        ['failure', 'cancelled', 'skipped'].map((result) =>
          row(`3-5 ${id} ${result}`, { results: { ...green('success'), [id]: result } }),
        ),
      ),
      row('6 tooling failure', { results: green('failure') }),
      row('6 tooling cancelled', { results: green('cancelled') }),
      row('7 run cancelled', { cancelled: true }),
      row('8 pull request', { event: 'pull_request', ref: 'refs/pull/7/merge' }),
      row('9 other branch', { ref: 'refs/heads/doit/TASK-1.18' }),
      row('10 schedule', { event: 'schedule', results: { ...skipped, tooling: 'success' } }),
      row('11 tag push', { ref: 'refs/tags/v1.0.0', results: green('skipped') }),
      row('12 pull request on main', { event: 'pull_request' }),
    ];
    for (const [label, context, expected] of rows) {
      expect(evaluate(condition, context), label).toBe(expected);
    }
    const allGreen = row('all green', {})[1];
    expect(() => evaluate(`${condition} && needs.extra.result == 'success'`, allGreen)).toThrow();
    expect(() => evaluate(`${condition} && github.sha == 'x'`, allGreen)).toThrow();
  });

  it('the checks job builds the Pages build and uploads dist as the Pages artifact only on a push to main', () => {
    const checks = job('checks');
    const names = checks.steps.map((step) => step.name);
    const build = names.indexOf('Build');
    expect(build).toBeGreaterThan(0);
    expect(checks.steps.map(runOf)[build]).toBe('npm run build:pages');
    const upload = checks.steps[build + 1];
    expect(upload?.name).toBe('Upload Pages artifact');
    const lines = upload?.body.split('\n') ?? [];
    expect(lines[0]).toBe(
      "        if: github.event_name == 'push' && github.ref == 'refs/heads/main'",
    );
    expect(lines[1]).toMatch(/^ {8}uses: actions\/upload-pages-artifact@/);
    expect(lines[1]?.replace(/^ {8}uses: /, '')).toMatch(PIN);
    expect(lines.slice(2)).toEqual(['        with:', '          path: dist', '']);
    for (const step of ['Lint', 'Typecheck', 'Playtest']) expect(names).toContain(step);
    expect(names.at(-1)).toBe('Playtest');

    for (const j of jobs) {
      const text = j.steps.map((step) => step.body).join('');
      expect(text.includes('actions/upload-pages-artifact@'), j.id).toBe(j.id === 'checks');
      expect(text.includes('actions/deploy-pages@'), j.id).toBe(j.id === 'deploy');
    }
  });

  it('the deploy job has only the Pages permissions, the github-pages environment and a non-cancelling pages concurrency group', () => {
    const deploy = job('deploy');
    expect(headerValue(deploy, 'name')).toBe('Deploy to GitHub Pages');
    expect(headerValue(deploy, 'runs-on')).toBe('ubuntu-24.04');
    expect(headerValue(deploy, 'timeout-minutes')).toBe('30');
    expect(/^ {4}permissions:\n((?: {6}.+\n)+)/m.exec(deploy.header)?.[1]).toBe(
      '      pages: write\n      id-token: write\n',
    );
    expect(ci).toMatch(/\npermissions:\n {2}contents: read\n\n/);
    expect([...ci.matchAll(/^permissions:$/gm)]).toHaveLength(1);
    for (const j of jobs.filter((other) => other.id !== 'deploy')) {
      expect(j.header, j.id).not.toMatch(/^ {4}permissions:/m);
    }
    expect(/^ {4}environment:\n((?: {6}.+\n)+)/m.exec(deploy.header)?.[1]).toBe(
      '      name: github-pages\n      url: ${{ steps.deployment.outputs.page_url }}\n',
    );
    expect(/^ {4}concurrency:\n((?: {6}.+\n)+)/m.exec(deploy.header)?.[1]).toBe(
      '      group: pages\n      cancel-in-progress: false\n',
    );
    expect(deploy.steps.map((step) => step.name)).toEqual(['Deploy to GitHub Pages']);
    const lines = deploy.steps[0]?.body.split('\n') ?? [];
    expect(lines[0]).toBe('        id: deployment');
    expect(lines[1]?.replace(/^ {8}uses: /, '')).toMatch(/^actions\/deploy-pages@/);
    expect(lines[1]?.replace(/^ {8}uses: /, '')).toMatch(PIN);
    expect(lines.slice(2)).toEqual(['']);
  });

  it('the Pages head links the TLH Trainer tab icon under the base path', () => {
    const icon = ICONS.find((entry) => entry.file === 'icons/icon-192.png');
    expect(icon?.size).toBe(192);
    for (const [tags, base] of [
      [installHeadTags('/texaslimittrainer/'), '/texaslimittrainer/'],
      [installHeadTags(), '/'],
    ] as const) {
      const icons = tags.filter((tag) => tag.tag === 'link' && tag.attrs?.rel === 'icon');
      expect(icons).toHaveLength(1);
      expect(icons[0]?.attrs).toEqual({
        rel: 'icon',
        type: 'image/png',
        sizes: '192x192',
        href: `${base}icons/icon-192.png`,
      });
      for (const tag of tags.filter((entry) => entry.tag === 'link')) {
        expect(String(tag.attrs?.href).startsWith(base)).toBe(true);
      }
    }
  });

  it('README and the install guide give the published URL', () => {
    const readme = read('README.md');
    const install = read('docs/ui/install.md');
    for (const text of [readme, install]) {
      expect(text).toContain(PAGES_URL);
      expect(text).not.toMatch(/not published/i);
    }
    const section = (heading: string) =>
      new RegExp(`^## ${heading}\\n([\\s\\S]*?)(?=^## )`, 'm').exec(readme)?.[1] ?? '';
    expect(section('Install as an app')).toContain(PAGES_URL);
    const row = section('Continuous integration')
      .split('\n')
      .find((line) => line.startsWith('| `Deploy to GitHub Pages`'));
    expect(row).toMatch(/only on a push to `main`, after every other job passes/);
    expect(install).toContain('Four tags');
    expect(install).not.toContain('Three tags');
    expect(install).toContain('rel="icon"');
  });
});
