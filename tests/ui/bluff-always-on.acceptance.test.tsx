import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings } from '../../src/table/settings';
import { SettingsScreen } from '../../src/ui/settings/SettingsScreen';
import { REPO_ROOT } from '../support/sandbox';

// TASK-16.16 (AC#3, REQ-110.10): nothing turns bot bluffing off, and the bluff rules read no setting.

const BLUFF = /bluff/i;
const SPECIFIER =
  /(?:^|[\s;}])(?:import|export)\b[^'"]*?\bfrom\s*['"](\.[^'"]+)['"]|\bimport\s*['"](\.[^'"]+)['"]/g;

function resolveImport(fromFile: string, specifier: string): string {
  const base = resolve(dirname(fromFile), specifier);
  const candidate = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, 'index.ts'),
    join(base, 'index.tsx'),
  ].find((p) => /\.(ts|tsx|json)$/.test(p) && existsSync(p));
  if (candidate === undefined) throw new Error(`cannot resolve ${specifier} from ${fromFile}`);
  return candidate;
}

/** Repo-relative paths of the roots and every file they reach through relative imports. */
function importClosure(roots: string[]): string[] {
  const seen = new Set<string>();
  const pending = roots.map((r) => join(REPO_ROOT, r));
  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    if (file.endsWith('.json')) continue;
    for (const m of readFileSync(file, 'utf8').matchAll(SPECIFIER)) {
      pending.push(resolveImport(file, m[1] ?? m[2] ?? ''));
    }
  }
  return [...seen].map((f) => relative(REPO_ROOT, f)).sort();
}

it('AC#3 no setting or Settings control turns bot bluffing off and the bluff rules read no setting', () => {
  expect(Object.keys(DEFAULT_SETTINGS).filter((k) => BLUFF.test(k))).toEqual([]);
  const parsed = parseSettings({ ...DEFAULT_SETTINGS, botBluffing: false });
  expect(Object.keys(parsed).filter((k) => BLUFF.test(k))).toEqual([]);

  const html = renderToString(
    <SettingsScreen onHome={() => undefined} settings={DEFAULT_SETTINGS} />,
  );
  expect(html).not.toMatch(BLUFF);

  const closure = importClosure(['src/bots/bluff.ts', 'src/bots/tag.ts', 'src/bots/decide.ts']);
  expect(closure.length).toBeGreaterThan(0);
  expect(closure).toContain('src/bots/bluff.ts');
  expect(closure).not.toContain('src/table/settings.ts');
  expect(closure.filter((f) => f.startsWith('src/storage/') || f.startsWith('src/ui/'))).toEqual(
    [],
  );
});
