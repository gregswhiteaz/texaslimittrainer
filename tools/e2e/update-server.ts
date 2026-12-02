// TASK-13.8 (A-7): a test-only static server that serves build N, then build N+1 after a deploy, at one origin,
// so e2e/update.spec.ts can test the whole update locally. Never part of the app or the 4173/4174 servers.
import { readFile, stat } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { extname, isAbsolute, join, relative } from 'node:path';

export type Build = 'n' | 'n1';

const BUILDS: readonly string[] = ['n', 'n1'] satisfies Build[];
const DEPLOY_PATH = '/__e2e/deploy';
/** A long-max-age host (AC#8): only an install that bypasses the HTTP cache gets N+1's files. */
const CACHE_CONTROL = 'public, max-age=31536000';

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
};

export function contentType(file: string): string {
  return CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream';
}

/** The regular file under `buildDir` that `pathname` names ('/' = index.html), or null if there is none or the
 *  path leads outside `buildDir`. */
export async function resolveFile(buildDir: string, pathname: string): Promise<string | null> {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  } catch {
    return null;
  }
  const file = join(buildDir, decoded);
  const inside = relative(buildDir, file);
  if (inside === '' || inside.startsWith('..') || isAbsolute(inside)) return null;
  try {
    return (await stat(file)).isFile() ? file : null;
  } catch {
    return null;
  }
}

/** One port's server: it serves `<root>/<deployed build>`, starting with `n`, until a deploy switches it. */
export function createUpdateServer(root: string): Server {
  let deployed: Build = 'n';
  return createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (request.method === 'POST' && url.pathname === DEPLOY_PATH) {
      const build = url.searchParams.get('build');
      if (build === null || !BUILDS.includes(build)) {
        response.writeHead(400, { 'Cache-Control': 'no-store' }).end();
        return;
      }
      deployed = build as Build;
      response.writeHead(204, { 'Cache-Control': 'no-store' }).end();
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const buildDir = join(root, deployed);
    void resolveFile(buildDir, url.pathname)
      .then(async (file) => {
        if (file === null) {
          response.writeHead(404).end();
          return;
        }
        const body = await readFile(file);
        response.writeHead(200, {
          'Content-Type': contentType(file),
          'Content-Length': body.length,
          'Cache-Control': CACHE_CONTROL,
        });
        response.end(request.method === 'HEAD' ? undefined : body);
      })
      .catch(() => {
        response.writeHead(500).end();
      });
  });
}
