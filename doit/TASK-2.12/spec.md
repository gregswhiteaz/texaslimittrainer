# Spec: TASK-2.12 — See a branded splash while the app loads

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-2.12 · Parent/epic: TASK-2 (Launch and set up a session) · Requirements: REQ-001, REQ-060.3, REQ-061.3 · Dream: limit-holdem-trainer

## 1. Summary
On launch the app shows a splash with the TLH logo and a loading indicator until the rules engine and strategy
data (charts, ranges) have loaded in the advice worker. Then Home opens with no click or key press. If loading
fails, the splash shows an error message and a Retry button. Retry starts a fresh advice worker and loads again.
The "unloadable strategy data" build is a Playwright init script, so production code gets no hook and makes no
new requests.

## 2. Scope
- In scope:
  - A `'ready'` advice request kind. The worker can only answer it once the rules engine and every strategy
    module (charts and ranges parsed when imported) have loaded.
  - `loadStrategy()`, which waits for that answer and fails on a worker error or after a timeout.
  - `SplashScreen` (loading and failed states), and an AppRoot gate: Splash, then App.
  - Splash styles, `docs/ui/splash.md`, unit, render and Playwright tests.
- Not doing:
  - Launch-time limits (REQ-055.4, TASK-13.9) and migration errors (REQ-054.3, E13). Neither is in any test
    here, every-push or slow.
  - Waiting on the settings, last-config, paused-session or report reads. App mounts after the splash and
    handles those reads as it does today, including the empty busy Game Config placeholder
    (`src/ui/App.tsx:446-447`) (A-2).
  - Showing the splash again after Return Home from the error screen, or on any other in-app navigation (A-3).
  - Lazy-loading or code-splitting the main-thread strategy modules. They stay statically bundled (D-1).
  - A service worker, offline caching or PWA manifest (E13). DoD#12 does not apply yet.
  - Any change to engine, bots, advice or stats code, or to strategy data. DoD#3, #6 and #9 are N/A.
  - Adding the splash to `e2e/support/screen-list.ts`. It lives in AppRoot, like `ErrorScreen`, not in App's
    `Screen` union, and it shows no money (A-5).
- Scope budget: files=11, lines=700

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Rules engine and strategy data have loaded" means the shared advice worker has answered a `'ready'` request. A worker `error`/`messageerror` event or no answer within `STRATEGY_LOAD_TIMEOUT_MS = 10_000` counts as a failure. On a timeout the client is disposed, so Retry builds a new worker. | yes | The worker bundle holds its own copy of the engine, bots, advice, charts and ranges, and is the only part that loads asynchronously (D-1). Without the timeout, a worker that hangs would leave the splash spinning with no Retry. | No timeout. A longer or shorter timeout. |
| A-2 | The splash waits only for strategy data. App mounts once the splash finishes, so its launch reads (settings, last config) start then. | yes | The AC names only the engine and strategy data. Gating on IndexedDB reads would couple the splash to E13 migration errors. | Also wait for the settings and last-config reads |
| A-3 | The splash shows once per page load. Return Home from the error screen keeps AppRoot's launch state at `'ready'` and does not show it again. | yes | REQ-001 is "on launch". The error screen already recovers the worker (`src/ui/AppRoot.tsx:64-68`). | Show the splash again after Return Home |
| A-4 | The "test build with unloadable strategy data" is a Playwright init script in `e2e/splash.spec.ts`. While `window.__tlhStrategyUnloadable` is true, each `new Worker(url)` whose URL contains `advice.worker` is built from a blob script that throws `Error('Injected strategy data failure')` when it runs. This is the same failure as a chart that fails `parseChart` on import (`src/advice/preflop.ts:23-25`). The script also calls `preventDefault()` on that worker's `error` event, so the error is not re-reported to `window`, and it counts advice-worker constructions in `window.__tlhAdviceWorkers`. | yes | It follows the pattern of `e2e/support/fault-injection.ts:3-4,26-74`: nothing in `src/` changes, a blob URL is not a network request, and it behaves the same in Chromium and WebKit. | `page.route` returning 404 for the worker asset (less certain to intercept worker scripts in WebKit). A separate Vite build mode (would put a hook in the production config). |
| A-5 | The splash is not added to the play-money screen list. | yes | `tests/ui/screen-list.acceptance.test.ts` scans only App's `Screen` routes and dialogs. ErrorScreen is not listed either. The splash shows no amounts. | Add an AppRoot-level entry type |
| A-6 | Layout: the splash is centred in the app's dark theme (`:root` background `#0e0f12`). The logo is 440 px wide (max 90 %), `width=512 height=512` attributes keep its aspect ratio, and the loading bar is an indeterminate red (`#d7262e`) bar on `#3a3f46`. Under `prefers-reduced-motion: reduce` the bar does not animate. | yes | Matches the storyboard (`dreams/limit-holdem-trainer/storyboards/Main.dc.html:17-25`) and REQ-060.3 (charcoal and red theme). The logo is 512×512 (sips). | The storyboard's static 65 % bar |
| A-7 | When the error appears, focus goes to the Retry button. A Retry that is still loading shows the loading state (no Retry button). | yes | Keyboard users can then retry with Enter. The alert role announces the message. | Leave focus on body |

## 3. Current system
- Entry: `src/main.tsx:14-21` starts the shared advice worker (`sharedAdviceClient()`) and then renders
  `<AppRoot/>` in StrictMode. `AppRoot` (`src/ui/AppRoot.tsx:18-77`) renders `ErrorScreen` or `App`. Its
  `#returnHome` replaces a failed worker (`:59-71`).
- Strategy data is bundled JSON, never fetched. Charts are `import … with { type: 'json' }`, parsed when the
  module loads (`src/advice/preflop.ts:3-5,23-25`). Ranges are the same (`src/advice/ranges.ts:16-19`), and so
  are bot styles (`src/bots/*.ts`). The build emits `dist/assets/index-*.js` (main) and
  `dist/assets/advice.worker-*.js`. Both inline the charts: `grep -c full-ring` gives 29 and 21. The main bundle
  evaluates them synchronously before the first render, so a failure there stops the app before React runs. The
  worker loads them asynchronously when it is constructed (`src/ui/advice/advice-client.ts:138-140`).
- Advice protocol: `AdviceRequest`/`AdviceResponse`/`AdviceValue` and `handleAdviceRequest`
  (`src/table/advice-service.ts:15-96`). Unknown kinds become `ok:false RangeError`. The client
  (`src/ui/advice/advice-client.ts:39-135`) enters its failed state on worker `error`/`messageerror`, and
  `dispose()` puts it there too (`:107-112`). `sharedAdviceClient()` replaces a failed client (`:150-153`).
- Logo: `src/assets/tlh-logo.jpg`, imported by `HomeScreen.tsx:1,68` and `PlayingCard.tsx:2`. It is emitted
  once as `dist/assets/tlh-logo-*.jpg`. There is no `public/` dir.
- Tests: `npm test` runs vitest in the node environment with coverage (`vite.config.ts:9-26`). UI tests use
  `renderToString` (`tests/ui/home.acceptance.test.tsx:1-20`). `npm run e2e` runs Playwright in Chromium and
  WebKit against `vite preview` on :4173 (`playwright.config.ts`). The axe helper is in `e2e/support/axe.ts`.
  The request-origin check pattern is at `e2e/smoke.spec.ts:9,35`. The fake worker is at
  `tests/ui/advice-client-recovery.test.ts:9-33`. `delayWorkerReplies` (`e2e/support/paused-clock.ts:50-81`)
  holds every worker reply for N real ms.
- Existing code to reuse:
  - `src/ui/advice/advice-client.ts` → `sharedAdviceClient`, `AdviceClient.dispose`, its failure state (no new worker plumbing).
  - `e2e/support/paused-clock.ts` → `delayWorkerReplies` (keeps the splash visible long enough to assert).
  - `e2e/support/axe.ts` → `expectNoSeriousAxeViolations`.
  - `e2e/support/fault-injection.ts` → its Worker-subclass init-script pattern (copied into the spec, not imported, so its counters stay separate).
  - `tests/ui/advice-client-recovery.test.ts` → the `FakeWorker` shape (copy).
  - `src/ui/styles.css` → `.screen`, `.screen .error-home` button style, `.visually-hidden`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The load gate is the advice worker's `'ready'` answer. Main-thread strategy modules stay static imports. | `import()` the advice modules on the main thread behind the splash | The worker is the one asynchronous load of engine and strategy data (§3). Dynamic import would split chunks and change many import sites outside this story's scope. | no | n/a |
| D-2 | New request kind `{ id, kind: 'ready' }`. `handleAdviceRequest` answers `{ id, ok: true, value: 'ready' }`, and `AdviceValue` gains `'ready'`. `AdviceClient.ready(): Promise<void>` sends it. | A worker-initiated "ready" post with `id: null` | Reuses id matching, failure and dispose semantics. A one-shot unsolicited message could arrive before the client listens. | no | n/a |
| D-3 | AppRoot holds `launch: 'loading' \| 'failed' \| 'ready'`. It renders `ErrorScreen` if there is an error, else `App` if `ready`, else `SplashScreen`. Each load attempt has a token, so only the latest one sets state. | A Splash state inside App's `Screen` union | Keeps App and the locked screen-list test untouched. Same level as ErrorScreen (A-5). | no | n/a |
| D-4 | Splash wording and markup (§5 Rules): logo alt "TLH Trainer", tagline "Practise fixed-limit Hold'em. Learn from every hand.", loading text "Loading rules engine and strategy charts…", error "TLH Trainer could not load its rules engine and strategy charts.", button "Retry"; no `<h1>` on the splash. Taken from the storyboard (`Main.dc.html:19-25`); the error line is new because the storyboard has no error state, and "Retry" comes from the requirement. | Omit the tagline; shorter error "Loading failed."; button "Try again" | User-visible text | yes | Q-1 (autopilot, 2026-11-29) |

## 5. Design

### Files to create / modify
- `src/table/advice-service.ts` — `'ready'` request kind and value (D-2).
- `src/ui/advice/advice-client.ts` — `ready()` method. The `Payload` union gains `{ kind: 'ready' }`.
- `src/ui/splash/strategy-load.ts` — new: `STRATEGY_LOAD_TIMEOUT_MS`, `loadStrategy()`.
- `src/ui/splash/SplashScreen.tsx` — new: the splash in its loading and failed states, plus exported text constants.
- `src/ui/AppRoot.tsx` — launch gate (D-3).
- `src/ui/styles.css` — `.splash-screen`, `.splash-logo`, `.splash-progress` (indeterminate keyframes, reduced-motion off), `.splash-retry`.
- `docs/ui/splash.md` — new: what the splash waits for, failure and Retry, timeout, test mechanism (A-4).
- `tests/table/advice-ready.test.ts` — new (unit: SPEC-07).
- `tests/ui/strategy-load.test.ts` — new (unit: SPEC-08, SPEC-09).
- `tests/ui/splash.acceptance.test.tsx` — new (render: SPEC-01, SPEC-03, SPEC-06).
- `e2e/splash.spec.ts` — new (browser: SPEC-01 to SPEC-06).

### Components, interfaces and data
```ts
// src/table/advice-service.ts
| { readonly id: number; readonly kind: 'ready' }            // added to AdviceRequest
export type AdviceValue = Action | Recommendation | GradeResult<Recommendation> | 'ready';
// handleAdviceRequest: case 'ready': return { id, ok: true, value: 'ready' };

// src/ui/advice/advice-client.ts
/** Resolves once this worker has loaded the rules engine and strategy data and answered; rejects if it fails. */
ready(): Promise<void>;   // this.#request({ kind: 'ready' }).then(() => undefined)

// src/ui/splash/strategy-load.ts
export const STRATEGY_LOAD_TIMEOUT_MS = 10_000;
/** Resolves when the advice worker reports ready. Rejects on worker failure, or after timeoutMs, when it
 *  disposes the client so the next sharedAdviceClient() builds a fresh worker. Clears its timer when it settles. */
export function loadStrategy(
  client: () => AdviceClient = () => sharedAdviceClient(),
  timeoutMs: number = STRATEGY_LOAD_TIMEOUT_MS,
): Promise<void>;

// src/ui/splash/SplashScreen.tsx
export const SPLASH_LOGO_ALT = 'TLH Trainer';
export const SPLASH_TAGLINE = "Practise fixed-limit Hold'em. Learn from every hand.";
export const SPLASH_LOADING = 'Loading rules engine and strategy charts…';
export const SPLASH_ERROR = 'TLH Trainer could not load its rules engine and strategy charts.';
export const SPLASH_RETRY = 'Retry';
export function SplashScreen(props: { readonly failed: boolean; readonly onRetry: () => void }): React.JSX.Element;
```
- AppRoot: state gains `launch`. `componentDidMount` calls `#load()` after adding its listeners. `#load()` does
  `const token = ++this.#loadToken`, then `setState({ launch: 'loading' })`, then
  `loadStrategy().then(ok, fail)`. Both callbacks return early if `token !== this.#loadToken`. `ok` sets
  `'ready'`. `fail` logs `console.error('Strategy data could not be loaded', error)` and sets `'failed'`.
  `componentWillUnmount` bumps the token. `onRetry = #load`. `#returnHome` leaves `launch` unchanged.

### Rules and algorithms
- Splash markup, in order:
  `<main className="screen splash-screen" aria-busy={!failed}>`
  `<img className="splash-logo" src={logoUrl} alt={SPLASH_LOGO_ALT} width={512} height={512}>`
  `<p className="splash-tagline">{SPLASH_TAGLINE}</p>`
  - While loading: `<div role="progressbar" aria-labelledby="splash-status" className="splash-progress">`
    with no `aria-valuenow` (indeterminate), then `<p id="splash-status" role="status">{SPLASH_LOADING}</p>`.
  - When failed: `<p role="alert" className="splash-error">{SPLASH_ERROR}</p>` and
    `<button type="button" className="splash-retry">{SPLASH_RETRY}</button>`, which takes focus when it
    mounts (A-7).
  - No `<h1>`. Home's `h1` "TLH Trainer" must stay the only level-1 heading named that, so existing e2e
    locators cannot match the splash.
- The logo is `import logoUrl from '../../assets/tlh-logo.jpg'`. No new image file anywhere.
- Retry: Splash returns to the loading state (progress bar and status, no Retry). `sharedAdviceClient()` sees
  the failed or disposed client and builds a new Worker, which sends `'ready'` again.
- Examples:
  - Healthy worker replies in about 100 ms: Splash shows for about 100 ms, then Home appears.
  - Worker throws on import: `error` event, client failed, `loadStrategy` rejects, error and Retry show.
    Retry with the fault cleared: a new worker, `'ready'`, Home.
  - Worker silent for 10 s: dispose, reject, error and Retry show.

### Error handling and configuration
- Load failure is logged with `console.error('Strategy data could not be loaded', error)` and never shown in
  detail. `loadStrategy` never causes an unhandled rejection, so AppRoot's `unhandledrejection` path is not hit.
- Config: `STRATEGY_LOAD_TIMEOUT_MS = 10_000` (A-1). There are no environment flags in `src/`.

## 6. Behaviour specification

### SPEC-01: The splash shows the logo and a loading indicator while loading
- Verifies: AC#1, DoD#1, DoD#7, DoD#8
- Behaviour: Given a fresh launch with every advice-worker reply held 2,000 real ms (`delayWorkerReplies`),
  When the page loads, Then before Home appears:
  - An `img` named `SPLASH_LOGO_ALT` is visible, and its `src` ends with the emitted `tlh-logo-*.jpg` asset.
  - A `progressbar` is visible, with no `aria-valuenow`, labelled `SPLASH_LOADING`, and a `status` with that
    text.
  - The tagline is visible.
  - No `Main menu` navigation and no Retry button are present.
  - axe reports no serious or critical violations.
  - Every request is to `http://localhost:4173` or a `blob:` URL.
  In render: `renderToString(<SplashScreen failed={false} onRetry={noop}/>)` has exactly one `<img>`, with
  `src="${logoUrl}"` and `alt="TLH Trainer"`. It has `role="progressbar"` without `aria-valuenow`,
  `role="status"` with `SPLASH_LOADING`, `aria-busy="true"`, and no `<button`. `renderToString(<AppRoot/>)`
  equals that loading splash and contains no `Main menu`.
- Verification: acceptance `e2e/splash.spec.ts::launch shows the logo and a loading indicator until loading completes` and acceptance `tests/ui/splash.acceptance.test.tsx::loading splash shows the logo and an indeterminate progress bar`

### SPEC-02: Home opens with no input when loading completes
- Verifies: AC#2, DoD#1, DoD#7
- Behaviour: Given SPEC-01's launch, When the held `'ready'` reply arrives, Then Home's level-1 heading
  "TLH Trainer" and the `New game` button become visible without any click, key press or mouse move. The
  splash logo, progress bar and status are gone. No `page.mouse`/`page.keyboard` call is made between `goto`
  and that assertion. On a normal launch (no delay) Home appears within the default expect timeout.
- Verification: acceptance `e2e/splash.spec.ts::launch shows the logo and a loading indicator until loading completes`

### SPEC-03: Unloadable strategy data shows the error and Retry, and Home does not open
- Verifies: AC#3, DoD#1, DoD#7, DoD#8
- Behaviour: Given the A-4 init script with `__tlhStrategyUnloadable = true` before load, When the app
  launches, Then:
  - An `alert` with exactly `SPLASH_ERROR` and a button named `Retry` are visible, and Retry is focused.
  - The logo is still shown, and no progressbar is present.
  - After a further 1,000 ms real wait, no `Main menu` navigation and no level-1 heading "TLH Trainer" exist.
  - The ErrorScreen heading "Something went wrong" is absent.
  - axe reports no serious or critical violations. All requests are same-origin or `blob:`.
  In render: `<SplashScreen failed onRetry={noop}/>` has `role="alert"` with `SPLASH_ERROR`, one
  `<button type="button"` with `Retry`, `aria-busy="false"`, and no `progressbar`.
- Verification: acceptance `e2e/splash.spec.ts::unloadable strategy data shows the error and Retry and never Home` and acceptance `tests/ui/splash.acceptance.test.tsx::failed splash shows the error and a Retry button`

### SPEC-04: Retry after the data becomes loadable opens Home
- Verifies: AC#4, DoD#1, DoD#7
- Behaviour: Given SPEC-03's error state with `__tlhAdviceWorkers = n`, When the test sets
  `__tlhStrategyUnloadable = false` and clicks Retry, Then `__tlhAdviceWorkers` becomes `n + 1` (loading
  restarted with a new worker), and Home's `New game` is visible with no further input. The alert and Retry are
  gone. Then New game → Start game shows the Table, proving the new worker serves the app.
- Verification: acceptance `e2e/splash.spec.ts::retry after the data becomes loadable opens home`

### SPEC-05: Retry while still unloadable shows the error again
- Verifies: AC#5, DoD#1, DoD#7
- Behaviour: Given SPEC-03's error state with `__tlhAdviceWorkers = n`, When the user focuses Retry by
  keyboard and presses Enter while the data is still unloadable, Then `__tlhAdviceWorkers` becomes `n + 1`, the
  alert with `SPLASH_ERROR` and the Retry button are visible again, and no `Main menu` exists. A second Retry
  (click) gives `n + 2` and the same error state.
- Verification: acceptance `e2e/splash.spec.ts::retry while still unloadable shows the error and retry again`

### SPEC-06: Splash and Home reuse the one logo file
- Verifies: AC#6, DoD#1
- Behaviour: Given the built app, When the splash and then Home show the logo, Then both `img` elements have the
  same resolved `src`. `dist/assets` contains exactly one `.jpg`, byte-identical to `src/assets/tlh-logo.jpg`.
  No file under `src/` other than `src/assets/tlh-logo.jpg` is byte-identical to it. No `public/` directory
  holds a copy. In render, the splash `img` `src` equals the `logoUrl` import of `src/assets/tlh-logo.jpg`.
- Verification: acceptance `e2e/splash.spec.ts::splash and home show the same single logo asset` and acceptance `tests/ui/splash.acceptance.test.tsx::the logo exists once in src and is the splash image`

### SPEC-07: The advice service answers a ready request
- Verifies: AC#2, DoD#1, DoD#4
- Behaviour: Given `handleAdviceRequest`, When called with `{ id: 7, kind: 'ready' }`, Then it returns
  `{ id: 7, ok: true, value: 'ready' }`. An unknown kind still returns `ok:false RangeError` as before.
- Verification: unit `tests/table/advice-ready.test.ts::ready request is answered ready`

### SPEC-08: loadStrategy resolves on ready and rejects on worker failure
- Verifies: AC#2, AC#3, DoD#1
- Behaviour: Given a fake worker client:
  - When it replies `{ id, ok: true, value: 'ready' }` to the posted `{ kind: 'ready' }`, Then `loadStrategy`
    resolves.
  - When the worker emits `error`, Then it rejects, and a following `sharedAdviceClient(create)` call builds a
    second fake.
- Verification: unit `tests/ui/strategy-load.test.ts::resolves on ready and rejects when the worker fails`

### SPEC-09: loadStrategy times out and disposes a silent worker
- Verifies: AC#5, DoD#1
- Behaviour: Given vitest fake timers and a fake worker that never replies, When 9,999 ms pass, Then the promise
  is still pending. When 10,000 ms have passed, Then it rejects, the client is `failed` (worker terminated
  once), and the next `sharedAdviceClient(create)` builds a new fake. When the reply comes before the timeout,
  then no timer remains (`vi.getTimerCount() === 0`).
- Verification: unit `tests/ui/strategy-load.test.ts::times out after ten seconds and disposes the client`

### SPEC-10: Earlier tests stay green; checks, coverage and the headless boundary
- Verifies: DoD#1, DoD#2, DoD#4, DoD#5, DoD#7
- Behaviour: Given the build, When `npm run lint`, `npm run typecheck`, `npm test` and the full `npm run e2e`
  run in Chromium and WebKit, Then:
  - Each exits 0 with no locked test file changed. The splash in front of Home needs no edit to an earlier
    test.
  - Coverage thresholds hold.
  - `src/table/advice-service.ts` gains no import, and `src/ui/splash/*` is not imported by `src/{engine,bots,advice,stats,table}`.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

### SPEC-11: CI green and story documentation published
- Verifies: DoD#10, DoD#11
- Behaviour: Given the pushed branch, Then the CI workflow is green, and `docs/ui/splash.md` plus the story
  doc are in Backlog.md.
- Verification: manual CI run on branch `doit/TASK-2.12` and `backlog doc list --plain`

### SPEC-12: Not-applicable DoD items
- Verifies: DoD#3, DoD#6, DoD#9, DoD#12
- Behaviour: Given this story's diff, Then none of DoD#3, #6, #9 or #12 applies:
  - No engine, bot or advice code changes, so no playtest is due. The only advice-protocol change is the inert
    `'ready'` case in `src/table/advice-service.ts`.
  - No strategy content changes.
  - No service worker exists yet.
  - The golden-spot suite still passes inside `npm test`.
- Verification: manual Judge confirms `git diff --stat main -- src/engine src/bots src/advice` is empty and no service worker is registered

## 7. Edge cases
- Worker throws on import or fails to load: SPEC-03.
- Worker hangs: SPEC-09 (timeout).
- Repeated failure and repeated Retry: SPEC-05.
- Recovery: SPEC-04.
- StrictMode double mount (dev only): the load token makes only the latest attempt set state. Both attempts
  share one client. No separate test (dev-only).
- Double-click on Retry: the button unmounts on the first click (loading state). Covered by SPEC-05's state
  checks.
- Unexpected error during the splash: AppRoot shows ErrorScreen as today. Not new.
- Worker reply delayed by the paused-clock helpers in existing e2e: the ready reply is a message, not a timer,
  so a paused page clock only delays, never blocks. Covered by the full e2e suite staying green.
- Empty, max, duplicate or permission cases: N/A, since there is no input or storage.

## 8. Security considerations
- Trust boundary: worker messages are already shape-checked (`advice-service.ts:60-64`). `'ready'` carries no
  data.
- The test fault lives only in `e2e/` (A-4). `src/` gains no global flag, query parameter or env switch.
- No new dependencies, network requests, secrets or randomness. The log line carries only the error object, as
  existing logs do.

## 9. Non-functional
- The splash adds one worker round trip, about 100 ms. No launch-time target here (REQ-055.4 is TASK-13.9), and
  no speed test is added to every push.
- Accessibility: axe has zero serious or critical violations in the loading and failed states (SPEC-01,
  SPEC-03), and Retry works by keyboard (SPEC-05). The progress animation stops under reduced motion (A-6).
- 1280×720 in Chromium and WebKit (the Playwright projects).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, then open http://localhost:4173. The splash shows, then Home. E2E: `npm run e2e -- e2e/splash.spec.ts`, then the full `npm run e2e`.
- New tests: `tests/table/advice-ready.test.ts` → SPEC-07; `tests/ui/strategy-load.test.ts` → SPEC-08, SPEC-09
  (own file so `sharedAdviceClient` module state does not leak); `tests/ui/splash.acceptance.test.tsx` →
  SPEC-01, SPEC-03, SPEC-06; `e2e/splash.spec.ts` → SPEC-01 to SPEC-06.
- Judge scenario:
  1. Build and preview, open the app, and see the logo and loading bar briefly, then Home without clicking.
  2. Run `e2e/splash.spec.ts` in both engines to see the error and Retry with unloadable data, Retry recovering,
     and Retry failing again.
  3. Run the whole e2e suite, which must stay green with the splash in front of Home.

## 11. Open questions
- None. Q-1 (splash wording) was resolved in D-4.

## 12. Clarifications log
See `doit/TASK-2.12/qa.md`.
