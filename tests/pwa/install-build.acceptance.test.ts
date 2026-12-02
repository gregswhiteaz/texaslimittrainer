import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readPrecacheList } from '../../tools/pwa/precache-plugin';
import { findStrayBuildImages, isImageFile, listFiles } from '../support/image-assets';
import { REPO_ROOT, sandboxEnv, TOOLCHAIN_TIMEOUT_MS } from '../support/sandbox';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ICON_FILES = [
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon-180.png',
];
const HEAD_TAGS = [
  '<link rel="manifest" href="/manifest.webmanifest">',
  '<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">',
  '<meta name="theme-color" content="#0e0f12">',
];
const CSP_META = '<meta http-equiv="Content-Security-Policy"';

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose: string;
}

const occurrences = (text: string, part: string) => text.split(part).length - 1;

// TASK-13.12: the production build is installable at / with icons generated from the logo.
describe('installable production build', () => {
  let tmp = '';
  let outDir = '';

  beforeAll(() => {
    tmp = mkdtempSync(join(tmpdir(), 'tlh-install-build-'));
    outDir = join(tmp, 'out');
    // The real production build: no e2e switch, and no NODE_ENV=test from Vitest.
    const env = sandboxEnv();
    delete env.TLH_E2E_NO_CSP;
    delete env.NODE_ENV;
    const result = spawnSync('npm', ['run', 'build', '--', '--outDir', outDir, '--emptyOutDir'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: TOOLCHAIN_TIMEOUT_MS,
      env,
    });
    expect(result.status, result.stdout + result.stderr).toBe(0);
  }, TOOLCHAIN_TIMEOUT_MS);

  afterAll(() => {
    rmSync(tmp, { recursive: true, force: true });
  });

  const manifest = () =>
    JSON.parse(readFileSync(join(outDir, 'manifest.webmanifest'), 'utf8')) as Record<
      string,
      unknown
    > & { icons: ManifestIcon[] };

  it('the built manifest names TLH Trainer, scopes the app to / and lists 192 and 512 px icons', () => {
    const m = manifest();
    expect(m.name).toBe('TLH Trainer');
    expect(m.short_name).toBe('TLH Trainer');
    expect(m.id).toBe('/');
    expect(m.start_url).toBe('/');
    expect(m.scope).toBe('/');
    expect(m.display).toBe('standalone');
    expect(m.background_color).toBe('#0e0f12');
    expect(m.theme_color).toBe('#0e0f12');
    expect(m.icons).toEqual([
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ]);

    for (const icon of m.icons) {
      const path = join(outDir, icon.src.slice(1));
      expect(existsSync(path), icon.src).toBe(true);
      const bytes = readFileSync(path);
      expect(Array.from(bytes.subarray(0, 8)), icon.src).toEqual(PNG_SIGNATURE);
      expect(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`, icon.src).toBe(icon.sizes);
    }
    expect(m.icons.filter((i) => i.purpose === 'any').map((i) => i.sizes)).toEqual([
      '192x192',
      '512x512',
    ]);
    for (const file of ICON_FILES) {
      expect(readFileSync(join(outDir, file)).length, file).toBeLessThanOrEqual(300 * 1024);
    }
  });

  it('the built index.html links the manifest and the 180 px apple-touch-icon after the CSP meta', () => {
    const html = readFileSync(join(outDir, 'index.html'), 'utf8');
    expect(occurrences(html, CSP_META)).toBe(1);
    for (const tag of HEAD_TAGS) {
      expect(occurrences(html, tag), tag).toBe(1);
      expect(html.indexOf(tag), tag).toBeGreaterThan(html.indexOf(CSP_META));
      expect(html.indexOf(tag), tag).toBeLessThan(html.indexOf('</head>'));
    }
    expect(occurrences(html, '<title>TLH Trainer</title>')).toBe(1);
    const apple = readFileSync(join(outDir, 'icons/apple-touch-icon-180.png'));
    expect([apple.readUInt32BE(16), apple.readUInt32BE(20)]).toEqual([180, 180]);
  });

  it('the build output images are the logo and its generated icons and any other image fails naming the file', () => {
    expect(findStrayBuildImages(outDir)).toEqual([]);
    const images = listFiles(outDir).filter(isImageFile).sort();
    expect(images).toHaveLength(5);
    expect(images.filter((file) => /^assets\/tlh-logo-[\w-]+\.jpg$/.test(file))).toHaveLength(1);
    expect(images.filter((file) => file.startsWith('icons/'))).toEqual([...ICON_FILES].sort());

    mkdirSync(join(outDir, 'assets'), { recursive: true });
    writeFileSync(join(outDir, 'assets/extra.webp'), '');
    writeFileSync(join(outDir, 'icons/icon-64.png'), '');
    try {
      const found = findStrayBuildImages(outDir);
      expect(found).toEqual(['assets/extra.webp', 'icons/icon-64.png']);
      let message = '';
      try {
        expect(found, 'Image files other than the TLH logo and its icons').toEqual([]);
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toContain('assets/extra.webp');
    } finally {
      rmSync(join(outDir, 'assets/extra.webp'));
      rmSync(join(outDir, 'icons/icon-64.png'));
    }
  });

  it('the manifest and icons are precached and every install URL is same-origin', () => {
    const list = readPrecacheList(readFileSync(join(outDir, 'sw.js'), 'utf8'));
    expect(list).toContain('manifest.webmanifest');
    for (const file of ICON_FILES) expect(list).toContain(file);

    const html = readFileSync(join(outDir, 'index.html'), 'utf8');
    const headUrls = [
      ...html.matchAll(/<link rel="(?:manifest|apple-touch-icon)" href="([^"]*)"/g),
    ].map((match) => match[1] ?? '');
    expect(headUrls).toHaveLength(2);
    const m = manifest();
    for (const url of [...headUrls, m.id, m.start_url, m.scope, ...m.icons.map((i) => i.src)]) {
      expect(url, String(url)).toMatch(/^\/(?!\/)/);
    }
  });
});
