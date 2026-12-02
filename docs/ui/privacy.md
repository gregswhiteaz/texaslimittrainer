# Privacy: all data stays on this device (TASK-13.5, REQ-058.1–REQ-058.3)

The app makes no request to any other server. It has no analytics, crash reporting or tracking, and it never
asks for a name, email, account, location or contact detail. Everything it keeps stays in the browser on this
device.

- `tools/privacy/csp-plugin.ts`: the policy `CONTENT_SECURITY_POLICY`, `injectCsp(html)` and the Vite plugin
  `cspPlugin({ enabled })`.
- `tools/privacy/personal-data.ts`: the personal-data word list and matcher, and a key walker for stored
  values. Both the static scan and the e2e scan use them.

## What the app never sends

There is no network code apart from loading its own files. The app loads `index.html`, its script and style
bundle, the advice worker script, the logo and `sw.js`, all from its own origin. The service worker fetches only
those same files. There is no `fetch` to another host, and no `sendBeacon`, `WebSocket` or `EventSource`. No
reporting endpoint exists. A Content-Security-Policy violation is only logged in the browser's console.

## The Content-Security-Policy

The built `index.html` carries this meta tag, directly after `<meta charset>` and before every script and
stylesheet:

```
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; worker-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'" />
```

| Directive              | Why                                                                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `default-src 'self'`   | Anything not named below (fonts, media, frames, the manifest) loads only from the app's origin.                                                                    |
| `script-src 'self'`    | Only the app's own bundle runs. Scripts from other hosts and inline scripts are refused.                                                                           |
| `style-src 'self'`     | Only the app's own stylesheet applies. No inline `<style>` and no stylesheet from another host. React `style` props still work, because they go through the CSSOM. |
| `connect-src 'self'`   | `fetch` and other connections can reach only the app's origin, so nothing can phone home.                                                                          |
| `worker-src 'self'`    | The advice worker and the service worker must come from the app's own files.                                                                                       |
| `img-src 'self' data:` | The app's images, plus the `data:` SVG arrow on select boxes in `src/ui/styles.css`.                                                                               |
| `object-src 'none'`    | No plugins or `<object>` embeds.                                                                                                                                   |
| `base-uri 'self'`      | An injected `<base>` cannot point relative URLs at another host.                                                                                                   |
| `form-action 'self'`   | A form can never post to another host.                                                                                                                             |

A meta tag cannot set `frame-ancestors` or a reporting endpoint. Neither is needed for a local-only app, and a
reporting endpoint would itself be a third-party request.

`injectCsp` fails the build if `index.html` does not hold exactly one `<meta charset="UTF-8" />`, so a build can
never ship without the policy.

## Why only the build has it

`cspPlugin` is `apply: 'build'` and adds the tag in `transformIndexHtml`. The source `index.html` and
`npm run dev` stay without a policy, because the dev server needs what the policy forbids. It needs the inline
React refresh preamble script, and the HMR client injects CSS as `<style>` elements. Users only ever run the
build.

The tag is added while Vite renders `index.html`, before the bundle is written. `precachePlugin` lists and
hashes the written files later, in `closeBundle`. So `sw.js` precaches and versions the `index.html` that holds
the policy, and the copy served offline carries it too. `cspPlugin()` is listed before `precachePlugin()` in
`vite.config.ts`. It must never move to `closeBundle` or rewrite `index.html` after the write.

## The two e2e servers and `TLH_E2E_NO_CSP`

`playwright.config.ts` starts two preview servers:

- `http://localhost:4173` serves a build made with `TLH_E2E_NO_CSP=1`, which has no policy. Every existing spec
  runs here. Many of them start `blob:` Web Workers (the paused-clock and axe helpers) or add inline
  `<style>`/`<script>` for test control. The policy blocks those, and WebKit blocks `blob:` workers even with
  Playwright's `bypassCSP`.
- `http://localhost:4174` serves the real production build from `dist-csp/`. Only `e2e/privacy.spec.ts` uses
  it.

`TLH_E2E_NO_CSP` is for that test server only. Never set it for a build you ship.
`tests/privacy/privacy-build.acceptance.test.ts` builds with it removed, and `e2e/privacy.spec.ts` checks that
the 4174 page carries the policy.

Rule: when you add a screen, add a visit to it in the full-session test of `e2e/privacy.spec.ts`. No other spec
runs under the policy, so that is the only place a violation on the new screen would show.

## What is stored on the device

- IndexedDB database `tlh-trainer`: stores `hands`, `sessions`, `reports`, `settings` and `meta`.
- Cache Storage: `tlh-precache-<version>`, the app's own files for offline use (see `offline.md`).
- No cookies, no `localStorage` and no `sessionStorage`.

The only name-like stored fields are seat display names: `'You'` for the user, or a generated bot name. There is
also `nextBotName`, a number that gives the position in the bot-name pool.

## The checks

- `tests/privacy/privacy-build.acceptance.test.ts`: the built policy, no tracking package in `package.json`,
  no tracking code or third-party URL in the build, and that `sw.js` precaches the CSP `index.html`. The only
  URLs allowed in the bundle are `www.w3.org` namespace identifiers and `https://react.dev/errors/` (React's
  error-decoder link). Neither is ever fetched.
- `tests/privacy/personal-data.acceptance.test.ts`: every form field in `src/ui` is a radio, checkbox or select
  with no personal wording. Every property of the stored record types is checked against an allowlist of the
  app-generated name fields.
- `e2e/privacy.spec.ts` (Chromium and WebKit): a 30-hand session with hints and reviews, then Home, Statistics
  and Settings. It requests only the app's files, has zero violations, and stores nothing personal. An injected
  script and fetch to another origin are blocked and reported. On the CSP-free 4173 build, the same probe
  succeeds.

## Checking it yourself

1. `npm run build && npm run preview`, then open http://localhost:4173 in Chrome.
2. DevTools → Elements: `<head>` holds the `Content-Security-Policy` meta tag.
3. Play a few hands with Hint and a review, then Leave table. Console shows no "Content Security Policy"
   message, and Network lists only `localhost:4173`.
4. In the Console, run
   `document.head.append(Object.assign(document.createElement('script'), { src: 'https://example.com/x.js' }))`.
   It is refused with a Content Security Policy error.
