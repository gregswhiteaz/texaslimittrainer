import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  listOutputFiles,
  precacheProblems,
  precacheVersion,
  readPrecacheList,
  renderServiceWorker,
} from '../../tools/pwa/precache-plugin';
import { REPO_ROOT } from '../support/sandbox';

const TEMPLATE = readFileSync(join(REPO_ROOT, 'src/pwa/service-worker.js'), 'utf8');

describe('precache helpers', () => {
  let dir: string;
  const write = (file: string, content: string) => {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), content);
  };

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'tlh-precache-'));
    write('index.html', '<!doctype html>');
    write('assets/a-1.js', 'console.log(1);');
    write('assets/b-2.css', 'body{}');
    write('nested/deep/c.json', '{}');
    write('sw.js', '// old worker');
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('lists every output file except the root sw.js, sorted, as POSIX paths', () => {
    expect(listOutputFiles(dir)).toEqual([
      'assets/a-1.js',
      'assets/b-2.css',
      'index.html',
      'nested/deep/c.json',
    ]);
  });

  it('versions the output by its paths and bytes', () => {
    const files = listOutputFiles(dir);
    const version = precacheVersion(dir, files);
    expect(version).toMatch(/^[0-9a-f]{16}$/);
    expect(precacheVersion(dir, files)).toBe(version);
    write('assets/a-1.js', 'console.log(2);');
    expect(precacheVersion(dir, files)).not.toBe(version);
  });

  it('renders the list and version into the template and reads the list back', () => {
    const files = listOutputFiles(dir);
    const rendered = renderServiceWorker(TEMPLATE, files, 'v-123');
    expect(readPrecacheList(rendered)).toEqual(files);
    expect(rendered).toContain("'tlh-precache-'");
    expect(rendered).toContain(JSON.stringify('v-123'));
  });

  it('throws naming a missing marker', () => {
    const template = TEMPLATE.replace('/* @precache-files */ []', '[]');
    expect(() => renderServiceWorker(template, [], 'v')).toThrow(
      'service-worker template is missing marker /* @precache-files */ []',
    );
    expect(() => readPrecacheList('self.x = 1;')).toThrow();
  });

  it('names every file missing from the list and every listed file not in the output', () => {
    expect(precacheProblems(['a', 'x'], ['a', 'b'])).toEqual([
      'missing from precache list: b',
      'not in build output: x',
    ]);
    expect(precacheProblems(['a', 'b'], ['b', 'a'])).toEqual([]);
  });
});
