import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { contentType, createUpdateServer, resolveFile } from '../../tools/e2e/update-server';

let root = '';
const servers: Server[] = [];
let first = '';
let second = '';

async function listening(): Promise<string> {
  const server = createUpdateServer(root);
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/** A raw GET, so `..` and `%2e%2e` reach the server unnormalised. */
function rawStatus(origin: string, path: string): Promise<number> {
  return new Promise((resolve, reject) => {
    request(`${origin}/`, { path }, (response) => {
      response.resume();
      resolve(response.statusCode ?? 0);
    })
      .on('error', reject)
      .end();
  });
}

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'tlh-update-server-'));
  mkdirSync(join(root, 'n', 'assets'), { recursive: true });
  mkdirSync(join(root, 'n1'));
  writeFileSync(join(root, 'n', 'index.html'), 'build n');
  writeFileSync(join(root, 'n', 'assets', 'a.js'), 'asset n');
  writeFileSync(join(root, 'n1', 'index.html'), 'build n1');
  writeFileSync(join(root, 'secret'), 'outside');
  first = await listening();
  second = await listening();
});

afterAll(async () => {
  await Promise.all(servers.map((server) => new Promise((done) => server.close(done))));
  rmSync(root, { recursive: true, force: true });
});

describe('update server', () => {
  it('serves build n with its content type and a long max-age', async () => {
    const index = await fetch(`${first}/`);
    expect(index.status).toBe(200);
    expect(index.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(index.headers.get('cache-control')).toBe('public, max-age=31536000');
    expect(await index.text()).toBe('build n');
    const asset = await fetch(`${first}/assets/a.js`);
    expect(asset.headers.get('content-type')).toBe('text/javascript');
    expect(await asset.text()).toBe('asset n');
    const head = await fetch(`${first}/`, { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
  });

  it('a deploy switches only its own port to n1', async () => {
    const deploy = await fetch(`${first}/__e2e/deploy?build=n1`, { method: 'POST' });
    expect(deploy.status).toBe(204);
    expect(deploy.headers.get('cache-control')).toBe('no-store');
    expect(await (await fetch(`${first}/`)).text()).toBe('build n1');
    expect((await fetch(`${first}/assets/a.js`)).status).toBe(404);
    expect(await (await fetch(`${second}/`)).text()).toBe('build n');
    await fetch(`${first}/__e2e/deploy?build=n`, { method: 'POST' });
    expect(await (await fetch(`${first}/`)).text()).toBe('build n');
  });

  it('never serves a file outside the deployed build', async () => {
    expect(await rawStatus(second, '/../n1/index.html')).toBe(404);
    expect(await rawStatus(second, '/%2e%2e/secret')).toBe(404);
    expect(await rawStatus(second, '/..%2fsecret')).toBe(404);
    expect(await rawStatus(second, '/missing.js')).toBe(404);
    expect(await rawStatus(second, '/assets')).toBe(404);
    expect(await rawStatus(second, '/%E0%A4%A')).toBe(404);
  });

  it('rejects unknown builds and other methods', async () => {
    expect((await fetch(`${first}/__e2e/deploy?build=x`, { method: 'POST' })).status).toBe(400);
    expect((await fetch(`${first}/__e2e/deploy`, { method: 'POST' })).status).toBe(400);
    expect((await fetch(`${first}/`, { method: 'PUT' })).status).toBe(405);
    expect((await fetch(`${first}/`, { method: 'POST' })).status).toBe(405);
    expect(await (await fetch(`${first}/`)).text()).toBe('build n');
  });
});

describe('resolveFile', () => {
  it('maps / to index.html and rejects paths outside the build', async () => {
    const build = join(root, 'n');
    expect(await resolveFile(build, '/')).toBe(join(build, 'index.html'));
    expect(await resolveFile(build, '/assets/a.js')).toBe(join(build, 'assets', 'a.js'));
    expect(await resolveFile(build, '/../secret')).toBeNull();
    expect(await resolveFile(build, '/%2e%2e/secret')).toBeNull();
    expect(await resolveFile(build, '/assets')).toBeNull();
    expect(await resolveFile(build, '/%')).toBeNull();
  });
});

describe('contentType', () => {
  it('names each served type and falls back to octet-stream', () => {
    expect(contentType('a.css')).toBe('text/css');
    expect(contentType('a.json')).toBe('application/json');
    expect(contentType('manifest.webmanifest')).toBe('application/json');
    expect(contentType('a.svg')).toBe('image/svg+xml');
    expect(contentType('a.png')).toBe('image/png');
    expect(contentType('a.JPG')).toBe('image/jpeg');
    expect(contentType('a.jpeg')).toBe('image/jpeg');
    expect(contentType('a.woff2')).toBe('font/woff2');
    expect(contentType('a.bin')).toBe('application/octet-stream');
  });
});
