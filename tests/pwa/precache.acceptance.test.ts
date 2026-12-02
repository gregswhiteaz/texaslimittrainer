import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  listOutputFiles,
  precacheProblems,
  readPrecacheList,
} from '../../tools/pwa/precache-plugin';
import { REPO_ROOT, TOOLCHAIN_TIMEOUT_MS } from '../support/sandbox';

// TASK-13.4 AC4: the service worker precaches exactly the files of the build output.
describe('precache completeness', () => {
  it(
    'the precache list in the built sw.js names every file in the build output',
    () => {
      const tmp = mkdtempSync(join(tmpdir(), 'tlh-precache-build-'));
      try {
        const outDir = join(tmp, 'out');
        const result = spawnSync(
          'npm',
          ['run', 'build', '--', '--outDir', outDir, '--emptyOutDir'],
          { cwd: REPO_ROOT, encoding: 'utf8', timeout: TOOLCHAIN_TIMEOUT_MS },
        );
        expect(result.status, result.stdout + result.stderr).toBe(0);

        const list = readPrecacheList(readFileSync(join(outDir, 'sw.js'), 'utf8'));
        const files = listOutputFiles(outDir);
        expect(precacheProblems(list, files)).toEqual([]);

        expect(list).toContain('index.html');
        expect(list).not.toContain('sw.js');
        expect(list.filter((file) => /^assets\/advice\.worker-[^/]+\.js$/.test(file))).toHaveLength(
          1,
        );
        expect(
          list.filter((file) => /^assets\/[^/]+\.js$/.test(file) && !file.includes('advice.worker'))
            .length,
        ).toBeGreaterThanOrEqual(1);
        expect(list.some((file) => /^assets\/[^/]+\.css$/.test(file))).toBe(true);
        expect(list.some((file) => /^assets\/tlh-logo-[^/]+\.jpg$/.test(file))).toBe(true);

        const withoutIndex = list.filter((file) => file !== 'index.html');
        expect(precacheProblems(withoutIndex, files)).toEqual([
          'missing from precache list: index.html',
        ]);
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }
    },
    TOOLCHAIN_TIMEOUT_MS,
  );
});
