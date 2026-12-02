// Service-worker template (TASK-13.4). tools/pwa/precache-plugin.ts fills in the two markers from the
// build output and writes it to <outDir>/sw.js. Cache-first from a versioned precache; no skipWaiting,
// so a new version only takes over at the next launch (REQ-065.2, TASK-13.8).

/**
 * Service-worker types written out here, because the project type-checks with the DOM lib only.
 * @typedef {Event & { waitUntil(promise: Promise<unknown>): void }} InstallOrActivateEvent
 * @typedef {InstallOrActivateEvent & { readonly request: Request, respondWith(response: Promise<Response>): void }} FetchRequestEvent
 * @typedef {object} WorkerScope
 * @property {{ readonly scope: string }} registration
 * @property {{ readonly origin: string }} location
 * @property {{ claim(): Promise<void> }} clients
 * @property {(type: 'install' | 'activate', listener: (event: InstallOrActivateEvent) => void) => void} onLifecycle
 * @property {(type: 'fetch', listener: (event: FetchRequestEvent) => void) => void} onFetch
 */

/** @type {readonly string[]} */
const PRECACHE_FILES = /* @precache-files */ [];
const PRECACHE_VERSION = /* @precache-version */ '';
const CACHE_PREFIX = 'tlh-precache-';
const CACHE = CACHE_PREFIX + PRECACHE_VERSION;

const sw = /** @type {WorkerScope} */ (/** @type {unknown} */ (self));
const onLifecycle = /** @type {WorkerScope['onLifecycle']} */ (self.addEventListener.bind(self));
const onFetch = /** @type {WorkerScope['onFetch']} */ (self.addEventListener.bind(self));
const urlOf = (/** @type {string} */ file) => new URL(file, sw.registration.scope).href;

onLifecycle('install', (event) => {
  // cache: 'reload' bypasses the HTTP cache, so a long max-age can never mix two builds' files (TASK-13.8 AC#8).
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(PRECACHE_FILES.map((file) => new Request(urlOf(file), { cache: 'reload' }))),
      ),
  );
});

onLifecycle('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => sw.clients.claim()),
  );
});

/**
 * A navigation gets the cached index.html (the app has no URL routes); anything else its own entry.
 * ignoreVary: files were precached without an Origin header, but crossorigin scripts and styles send
 * one, and the server answers with `Vary: Origin`.
 */
async function respond(/** @type {Request} */ request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request.mode === 'navigate' ? urlOf('index.html') : request, {
    ignoreVary: true,
  });
  return cached ?? fetch(request);
}

onFetch('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== sw.location.origin) return;
  event.respondWith(respond(request));
});
