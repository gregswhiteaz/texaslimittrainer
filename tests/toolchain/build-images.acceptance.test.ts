import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findStrayBuildImages, isImageFile, listFiles } from '../support/image-assets';
import { REPO_ROOT, TOOLCHAIN_TIMEOUT_MS } from '../support/sandbox';

describe('build images', () => {
  it(
    "the build output's only image is the TLH logo",
    () => {
      const tmp = mkdtempSync(join(tmpdir(), 'tlh-build-images-'));
      try {
        const outDir = join(tmp, 'out');
        const result = spawnSync(
          'npm',
          ['run', 'build', '--', '--outDir', outDir, '--emptyOutDir'],
          { cwd: REPO_ROOT, encoding: 'utf8', timeout: TOOLCHAIN_TIMEOUT_MS },
        );
        expect(result.status, result.stdout + result.stderr).toBe(0);

        const images = listFiles(outDir).filter(isImageFile);
        expect(images.filter((file) => /^assets\/tlh-logo-[\w-]+\.jpg$/.test(file))).toHaveLength(
          1,
        );
        expect(findStrayBuildImages(outDir)).toEqual([]);
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }
    },
    TOOLCHAIN_TIMEOUT_MS,
  );
});
