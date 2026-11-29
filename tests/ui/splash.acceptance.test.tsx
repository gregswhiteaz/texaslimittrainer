import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import logoUrl from '../../src/assets/tlh-logo.jpg';
import { AppRoot } from '../../src/ui/AppRoot';
import {
  SPLASH_ERROR,
  SPLASH_LOADING,
  SPLASH_LOGO_ALT,
  SPLASH_RETRY,
  SPLASH_TAGLINE,
  SplashScreen,
} from '../../src/ui/splash/SplashScreen';

const noop = (): void => undefined;
/** Markup with apostrophes unescaped, so text constants compare directly. */
const text = (html: string): string => html.replace(/&#x27;/g, "'");

describe('Splash acceptance (TASK-2.12)', () => {
  it('loading splash shows the logo and an indeterminate progress bar', () => {
    const html = renderToString(<SplashScreen failed={false} onRetry={noop} />);
    const images = html.match(/<img[^>]*>/g) ?? [];
    expect(images).toHaveLength(1);
    expect(images[0]).toContain(`src="${logoUrl}"`);
    expect(images[0]).toContain(`alt="${SPLASH_LOGO_ALT}"`);
    expect(SPLASH_LOGO_ALT).toBe('TLH Trainer');
    const progress = /<div[^>]*role="progressbar"[^>]*>/.exec(html)?.[0] ?? '';
    expect(progress).not.toBe('');
    expect(progress).not.toContain('aria-valuenow');
    expect(html).toMatch(new RegExp(`role="status"[^>]*>${SPLASH_LOADING}</p>`));
    expect(html).toContain('aria-busy="true"');
    expect(text(html)).toContain(SPLASH_TAGLINE);
    expect(html).not.toContain('<button');
    expect(html).not.toContain('<h1');

    const root = renderToString(<AppRoot />);
    expect(root).toBe(html);
    expect(root).not.toContain('Main menu');
  });

  it('failed splash shows the error and a Retry button', () => {
    const html = renderToString(<SplashScreen failed onRetry={noop} />);
    expect(html).toContain(`<p role="alert" class="splash-error">${SPLASH_ERROR}</p>`);
    const buttons = html.match(/<button[^>]*>.*?<\/button>/g) ?? [];
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toMatch(/^<button type="button"/);
    expect(buttons[0]).toContain(`>${SPLASH_RETRY}</button>`);
    expect(SPLASH_RETRY).toBe('Retry');
    expect(html).toContain('aria-busy="false"');
    expect(html).not.toContain('progressbar');
    expect(html).not.toContain('role="status"');
    expect(html.match(/<img[^>]*>/g)).toHaveLength(1);
  });

  it('the logo exists once in src and is the splash image', () => {
    const logoPath = join('src', 'assets', 'tlh-logo.jpg');
    const logo = readFileSync(logoPath);
    const copies: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (readFileSync(path).equals(logo)) copies.push(path);
      }
    };
    walk('src');
    expect(copies).toEqual([logoPath]);
    expect(existsSync('public')).toBe(false);

    const html = renderToString(<SplashScreen failed={false} onRetry={noop} />);
    expect(/<img[^>]*src="([^"]*)"/.exec(html)?.[1]).toBe(logoUrl);
  });
});
