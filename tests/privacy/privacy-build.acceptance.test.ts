import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  listOutputFiles,
  precacheVersion,
  readPrecacheList,
} from '../../tools/pwa/precache-plugin';
import { CONTENT_SECURITY_POLICY } from '../../tools/privacy/csp-plugin';
import { REPO_ROOT, sandboxEnv, TOOLCHAIN_TIMEOUT_MS } from '../support/sandbox';

const CSP_LINE = `    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; worker-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'" />`;
const CSP_META = /<meta http-equiv="Content-Security-Policy" content="([^"]*)"/g;

const TRACKING_PACKAGE =
  /analytic|telemetry|tracking|tracker|sentry|segment|mixpanel|amplitude|posthog|plausible|matomo|hotjar|datadog|newrelic|bugsnag|rollbar|logrocket|fullstory|gtag|heap/i;
const TRACKING_CODE =
  /google-analytics|googletagmanager|\bgtag\(|sentry\.io|mixpanel|segment\.(io|com)|amplitude\.com|posthog|plausible\.io|matomo|hotjar|datadoghq|nr-data\.net|bugsnag|\brollbar\b|logrocket|fullstory|heapanalytics|clarity\.ms|sendBeacon/i;
const URL_PATTERN = /https?:\/\/[^\s"'`)<>\\]+/g;

function decodeEntities(text: string): string {
  return text
    .replaceAll('&#39;', "'")
    .replaceAll('&apos;', "'")
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&');
}

function parsePolicy(policy: string): Record<string, string[]> {
  return Object.fromEntries(
    decodeEntities(policy)
      .split(';')
      .map((directive) => directive.trim())
      .filter((directive) => directive !== '')
      .map((directive) => {
        const [name = '', ...sources] = directive.split(/\s+/);
        return [name, sources];
      }),
  );
}

/** Namespace identifiers and React's error-decoder link are strings, never loads (TASK-13.5 A-11). */
function allowedUrl(url: string): boolean {
  return new URL(url).host === 'www.w3.org' || url.startsWith('https://react.dev/errors/');
}

/** Findings for one build file: tracking code and every third-party URL. */
function scanBuildFile(name: string, text: string): string[] {
  const findings: string[] = [];
  const tracking = TRACKING_CODE.exec(text);
  if (tracking) findings.push(`tracking code ${tracking[0]} in ${name}`);
  for (const [url] of text.matchAll(URL_PATTERN)) {
    if (!allowedUrl(url)) findings.push(`third-party URL ${url} in ${name}`);
  }
  return findings;
}

function scanPackage(pkg: {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}): string[] {
  return Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
    .filter((name) => TRACKING_PACKAGE.test(name))
    .map((name) => `tracking package ${name}`);
}

// TASK-13.5 AC2, AC4: the production build carries the CSP and nothing that reports elsewhere.
describe('privacy of the production build', () => {
  let tmp = '';
  let outDir = '';

  beforeAll(() => {
    tmp = mkdtempSync(join(tmpdir(), 'tlh-privacy-build-'));
    outDir = join(tmp, 'out');
    // The real production build: no e2e switch, and no NODE_ENV=test from Vitest (that builds dev React).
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

  it("the built index.html Content-Security-Policy allows only 'self' for scripts, styles, connections and workers", () => {
    const html = readFileSync(join(outDir, 'index.html'), 'utf8');
    const metas = [...html.matchAll(CSP_META)];
    expect(metas).toHaveLength(1);
    const [meta] = metas as [RegExpExecArray];
    expect(decodeEntities(meta[1] ?? '')).toBe(CONTENT_SECURITY_POLICY);

    const policy = parsePolicy(meta[1] ?? '');
    for (const directive of [
      'default-src',
      'script-src',
      'style-src',
      'connect-src',
      'worker-src',
    ]) {
      expect(policy[directive], directive).toEqual(["'self'"]);
    }
    for (const [directive, sources] of Object.entries(policy)) {
      for (const source of sources) {
        expect(source, directive).not.toMatch(/'unsafe-inline'|'unsafe-eval'|blob:|\*|http/);
      }
    }

    expect(meta.index).toBeLessThan(html.indexOf('<script'));
    expect(meta.index).toBeLessThan(html.indexOf('<link'));
  });

  it('the build and package.json carry no tracking library and no third-party runtime URL', () => {
    const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as Parameters<
      typeof scanPackage
    >[0];
    expect(scanPackage(pkg)).toEqual([]);

    const files = [...listOutputFiles(outDir), 'sw.js'].filter((file) =>
      /\.(js|css|html)$/.test(file),
    );
    expect(files.filter((file) => file.endsWith('.js')).length).toBeGreaterThanOrEqual(1);
    expect(files).toContain('sw.js');
    expect(
      files.flatMap((file) => scanBuildFile(file, readFileSync(join(outDir, file), 'utf8'))),
    ).toEqual([]);

    // The scanners can fail.
    expect(scanBuildFile('probe.js', 'fetch("https://cdn.example.com/x.js")')).toEqual([
      'third-party URL https://cdn.example.com/x.js in probe.js',
    ]);
    expect(scanPackage({ dependencies: { '@sentry/browser': '1.0.0' } })).toEqual([
      'tracking package @sentry/browser',
    ]);
  });

  it('the service worker precaches the CSP index.html', () => {
    const sw = readFileSync(join(outDir, 'sw.js'), 'utf8');
    expect(readPrecacheList(sw)).toContain('index.html');
    expect(readFileSync(join(outDir, 'index.html'), 'utf8')).toContain(CSP_LINE);
    const version = /const PRECACHE_VERSION = "([^"]*)";/.exec(sw)?.[1];
    expect(version).toBe(precacheVersion(outDir, listOutputFiles(outDir)));
  });
});
