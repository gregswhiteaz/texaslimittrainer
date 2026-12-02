import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test, type BrowserContext } from '@playwright/test';
import { ICONS } from '../tools/pwa/app-icons';
import { CONTENT_SECURITY_POLICY } from '../tools/privacy/csp-plugin';

// TASK-13.12: the production build (CSP, 4174) can be installed as an app. Installing itself is a manual check
// (docs/ui/install.md); these checks cover what the browser reads when it installs.

declare global {
  interface Window {
    __tlhInstallPrompts: number;
  }
}

const ORIGIN = 'http://localhost:4174';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const LOGO_URL = `data:image/jpeg;base64,${readFileSync(join(ROOT, 'src/assets/tlh-logo.jpg')).toString('base64')}`;
const MAX_LOGO_DIFF = 6;
const MIN_MIRRORED_DIFF = 15;

test.use({ baseURL: ORIGIN });

/** Init script: counts beforeinstallprompt events, Chromium's signal that the page is installable. */
function countInstallPrompts(): void {
  window.__tlhInstallPrompts = 0;
  window.addEventListener('beforeinstallprompt', () => {
    window.__tlhInstallPrompts += 1;
  });
}

/** Opens `/` in a fresh full-Chromium profile (the headless shell never fires beforeinstallprompt, A-7). */
async function withFreshProfile(
  check: (prompts: () => Promise<number>, consoleErrors: string[]) => Promise<void>,
  prepare?: (context: BrowserContext) => Promise<void>,
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'tlh-install-profile-'));
  const context = await chromium.launchPersistentContext(dir, { channel: 'chromium' });
  try {
    await context.addInitScript(countInstallPrompts);
    await prepare?.(context);
    const page = context.pages()[0] ?? (await context.newPage());
    const consoleErrors: string[] = [];
    page.on('console', (message) => {
      if (/Content Security Policy|Refused to/i.test(message.text())) {
        consoleErrors.push(message.text());
      }
    });
    await page.goto(`${ORIGIN}/`);
    await check(() => page.evaluate(() => window.__tlhInstallPrompts), consoleErrors);
  } finally {
    await context.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('Chromium fires beforeinstallprompt for the production build and not without its manifest', async ({
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'beforeinstallprompt is Chromium-only');
  test.setTimeout(60_000);

  await withFreshProfile(async (prompts, consoleErrors) => {
    await expect.poll(prompts, { timeout: 10_000 }).toBeGreaterThanOrEqual(1);
    expect(consoleErrors.filter((text) => /manifest/i.test(text))).toEqual([]);
  });

  // Negative control: the same build with the manifest link stripped is not installable.
  await withFreshProfile(
    async (prompts) => {
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      expect(await prompts()).toBe(0);
    },
    async (context) => {
      await context.route(`${ORIGIN}/`, async (route) => {
        const response = await route.fetch();
        const html = (await response.text()).replace(/<link rel="manifest"[^>]*>/, '');
        expect(html).not.toContain('rel="manifest"');
        await route.fulfill({ response, body: html });
      });
    },
  );
});

test('the head has the TLH Trainer title, the 180 px apple-touch-icon and the manifest link', async ({
  page,
}) => {
  await page.goto('/');
  expect(await page.title()).toBe('TLH Trainer');

  const apple = page.locator('head link[rel="apple-touch-icon"]');
  await expect(apple).toHaveCount(1);
  await expect(apple).toHaveAttribute('href', '/icons/apple-touch-icon-180.png');
  const size = await page.evaluate(async (href) => {
    const image = new Image();
    image.src = href;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }, '/icons/apple-touch-icon-180.png');
  expect(size).toEqual([180, 180]);

  const manifest = page.locator('head link[rel="manifest"]');
  await expect(manifest).toHaveCount(1);
  await expect(manifest).toHaveAttribute('href', '/manifest.webmanifest');
  const fetched = await page.evaluate(async () => {
    const response = await fetch('/manifest.webmanifest');
    return { status: response.status, json: (await response.json()) as { name: string } };
  });
  expect(fetched.status).toBe(200);
  expect(fetched.json.name).toBe('TLH Trainer');
});

test('every icon is the TLH logo resized and padded only', async ({ page }) => {
  await page.goto('/');
  const referenced = await page.evaluate(async () => {
    const manifest = (await (await fetch('/manifest.webmanifest')).json()) as {
      icons: { src: string }[];
    };
    const apple = document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href');
    return [...manifest.icons.map((icon) => icon.src), apple];
  });
  expect(referenced.sort()).toEqual(ICONS.map((icon) => `/${icon.file}`).sort());

  const diffs = await page.evaluate(
    async ({ icons, logoUrl }) => {
      const load = async (src: string) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        return image;
      };
      const pixels = (size: number, draw: (context: CanvasRenderingContext2D) => void) => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('No 2D canvas context');
        context.fillStyle = '#000000';
        context.fillRect(0, 0, size, size);
        context.imageSmoothingQuality = 'high';
        draw(context);
        return context.getImageData(0, 0, size, size).data;
      };
      /** Mean absolute difference of each RGB channel. */
      const meanDiff = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
        const sums = [0, 0, 0];
        for (let i = 0; i < a.length; i += 4) {
          for (let c = 0; c < 3; c++)
            sums[c] = (sums[c] ?? 0) + Math.abs((a[i + c] ?? 0) - (b[i + c] ?? 0));
        }
        return sums.map((sum) => sum / (a.length / 4));
      };
      const logo = await load(logoUrl);
      const results = [];
      for (const { file, size, content } of icons) {
        const icon = await load(`/${file}`);
        const offset = (size - content) / 2;
        const actual = pixels(size, (context) => context.drawImage(icon, 0, 0, size, size));
        const expected = pixels(size, (context) =>
          context.drawImage(logo, offset, offset, content, content),
        );
        const mirrored = pixels(size, (context) => {
          context.translate(offset + content, 0);
          context.scale(-1, 1);
          context.drawImage(logo, 0, offset, content, content);
        });
        results.push({
          file,
          logo: meanDiff(actual, expected),
          mirrored: meanDiff(actual, mirrored),
        });
      }
      return results;
    },
    { icons: ICONS, logoUrl: LOGO_URL },
  );

  expect(diffs).toHaveLength(ICONS.length);
  for (const { file, logo, mirrored } of diffs) {
    for (const diff of logo)
      expect(diff, `${file} against the logo`).toBeLessThanOrEqual(MAX_LOGO_DIFF);
    for (const diff of mirrored) {
      expect(diff, `${file} against the mirrored logo`).toBeGreaterThanOrEqual(MIN_MIRRORED_DIFF);
    }
  }
});

test('after the e2e servers build, dist holds the CSP build and the CSP-free build is only in dist-e2e', ({
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'reads build folders from disk once');
  const served = readFileSync(join(ROOT, 'dist/index.html'), 'utf8');
  const e2e = readFileSync(join(ROOT, 'dist-e2e/index.html'), 'utf8');
  expect(served).toContain(
    `<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}"`,
  );
  expect(e2e).not.toContain('Content-Security-Policy');
});
