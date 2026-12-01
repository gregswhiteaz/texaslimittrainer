import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { chai, describe, expect, it } from 'vitest';
import { findStrayImages } from '../support/image-assets';
import { REPO_ROOT } from '../support/sandbox';

const MESSAGE = 'Image files other than the TLH logo';

// Print the whole list in the failure message, so it names every stray file (chai truncates at 40 chars).
chai.config.truncateThreshold = 0;

function withTree(files: readonly string[], check: (root: string) => void): void {
  const root = mkdtempSync(join(tmpdir(), 'tlh-images-'));
  try {
    for (const file of files) {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), '');
    }
    check(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe('image assets', () => {
  it('npm test fails naming any image file other than the TLH logo', () => {
    expect(findStrayImages(REPO_ROOT), MESSAGE).toEqual([]);

    withTree(
      ['src/assets/tlh-logo.jpg', 'src/ui/felt.png', 'src/ui/Chip.SVG', 'public/icon.ico'],
      (root) => {
        const found = findStrayImages(root);
        expect(found).toEqual(['public/icon.ico', 'src/ui/Chip.SVG', 'src/ui/felt.png']);
        expect(() => expect(found, MESSAGE).toEqual([])).toThrow(/src\/ui\/felt\.png/);
      },
    );

    withTree(['src/assets/tlh-logo.jpg', 'src/main.tsx'], (root) => {
      expect(findStrayImages(root)).toEqual([]);
    });
  });
});
