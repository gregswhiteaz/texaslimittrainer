import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import react from '@vitejs/plugin-react';
import { build, type Rolldown } from 'vite';

const APP_VERSION = (
  JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;
const HARNESS_ENTRY = fileURLToPath(new URL('./table-harness.tsx', import.meta.url));
const SCENES_ENTRY = fileURLToPath(new URL('./table-scenes.tsx', import.meta.url));
const ADVICE_ENTRY = fileURLToPath(new URL('./advice-harness.tsx', import.meta.url));
const PACE_ENTRY = fileURLToPath(new URL('./pace-harness.tsx', import.meta.url));
const RECORDS_ENTRY = fileURLToPath(new URL('./records-harness.tsx', import.meta.url));
const REALISTIC_ENTRY = fileURLToPath(new URL('./realistic-harness.tsx', import.meta.url));
const BOT_SPEED_ENTRY = fileURLToPath(new URL('./bot-speed-harness.ts', import.meta.url));
const HINT_SPEED_ENTRY = fileURLToPath(new URL('./hint-speed-harness.tsx', import.meta.url));
const REVIEW_SPEED_ENTRY = fileURLToPath(new URL('./review-speed-harness.tsx', import.meta.url));
const HARNESS_HTML =
  '<!doctype html><html lang="en"><head><title>Table harness</title></head><body><div id="root"></div></body></html>';
const APP_CSS = readFileSync(new URL('../../src/ui/styles.css', import.meta.url), 'utf8');
/** Harness pages are served at the app's origin, so workers can start (D-4). */
const HARNESS_ORIGIN = 'http://localhost:4173';

/** One bot request's computation window (A-5): postMessage to the response's message event. */
export interface AdviceWindow {
  id: number;
  seat: number;
  street: string;
  start: number;
  end: number | null;
  reply: unknown;
}
export interface AdviceEvent {
  type: 'pointerover' | 'resize';
  /** event.timeStamp */
  at: number;
  /** Timestamp of the second requestAnimationFrame callback after the event (A-4). */
  repaint: number | null;
}
export interface AdviceRecord {
  hands: unknown[];
  windows: AdviceWindow[];
  computing: boolean;
  longTasks: { start: number; duration: number }[];
  /** Every requestAnimationFrame timestamp. */
  frames: number[];
  events: AdviceEvent[];
}

/** One Hint click (TASK-8.3 A-3), in the page's performance.now() timebase. */
export interface HintSpeedSample {
  players: number;
  /** section[aria-label="Table"] data-street at the click. */
  street: string;
  /** The click's event.timeStamp. */
  clickAt: number;
  /** rAF timestamp after [data-part="hint-action"] appears; null until then. */
  paintedAt: number | null;
}
export interface HintSpeedRecord {
  hints: HintSpeedSample[];
  longTasks: { start: number; duration: number }[];
}

/** One hand that opened a review (TASK-9.8 A-3), in the page's performance.now() timebase. */
export interface ReviewSpeedHand {
  players: number;
  /** performance.now() in onHandComplete. */
  endAt: number;
  /** rAF timestamp after aside.review-panel appears; null until then (or never). */
  paintedAt: number | null;
}
/** One advice worker request: main-thread post and reply-receipt times (TASK-9.8 A-10). */
export interface AdviceRequestStamp {
  id: number;
  kind: string;
  postAt: number;
  replyAt: number | null;
}
export interface ReviewSpeedRecord {
  hands: ReviewSpeedHand[];
  requests: AdviceRequestStamp[];
}

declare global {
  interface Window {
    __tlhAdvice: AdviceRecord;
    __tlhHintSpeed: HintSpeedRecord;
    __tlhReviewSpeed: ReviewSpeedRecord;
    __replayDraws: number;
  }
}

/**
 * Makes every 4-word Uint32Array request (one replay code) receive `words` and every 2-word request (the
 * session seating, TASK-2.13 D-6) receive `0, 0`, today's seating; other requests use the real generator
 * (A-11). Runs in the page, via addInitScript or evaluate.
 */
export function stubReplayWords(words: readonly number[]): void {
  const original = crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues = ((array: ArrayBufferView<ArrayBuffer>) => {
    if (array instanceof Uint32Array && array.length === 4) {
      array.set(words);
      return array;
    }
    if (array instanceof Uint32Array && array.length === 2) {
      array.set([0, 0]);
      return array;
    }
    return original(array);
  }) as typeof crypto.getRandomValues;
}

/** Init script (after stubReplayWords): counts replay-code draws, i.e. 4-word Uint32Array requests. */
export function countReplayDraws(): void {
  const stubbed = crypto.getRandomValues.bind(crypto);
  window.__replayDraws = 0;
  crypto.getRandomValues = ((array: ArrayBufferView<ArrayBuffer>) => {
    if (array instanceof Uint32Array && array.length === 4) window.__replayDraws += 1;
    return stubbed(array);
  }) as typeof crypto.getRandomValues;
}

/** Replay-code draws counted by countReplayDraws. */
export const replayDraws = (page: Page) => page.evaluate(() => window.__replayDraws);

/**
 * Makes every 2-word Uint32Array request (the session seating, TASK-2.13 D-6) receive `words` (length 2);
 * other requests go to the function it wraps, so added after stubReplayWords it overrides that zero pin.
 * Runs in the page, via addInitScript or evaluate.
 */
export function stubSeatingWords(words: readonly number[]): void {
  const original = crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues = ((array: ArrayBufferView<ArrayBuffer>) => {
    if (array instanceof Uint32Array && array.length === 2) {
      array.set(words);
      return array;
    }
    return original(array);
  }) as typeof crypto.getRandomValues;
}

/** Builds `entry` as one IIFE script; assets such as the logo are inlined as data URLs. */
async function buildIife(entry: string, name: string): Promise<string> {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    plugins: [react()],
    // As vite.config.ts: the Table imports the Settings overlay, whose version line reads __APP_VERSION__.
    define: {
      'process.env.NODE_ENV': '"production"',
      __APP_VERSION__: JSON.stringify(APP_VERSION),
    },
    build: {
      write: false,
      minify: false,
      lib: { entry, formats: ['iife'], name },
    },
  });
  const outputs = (Array.isArray(result) ? result : [result]) as Rolldown.RolldownOutput[];
  const chunk = outputs
    .flatMap((output) => output.output)
    .find((file) => file.type === 'chunk' && file.isEntry);
  if (!chunk || chunk.type !== 'chunk') throw new Error('Vite produced no JavaScript chunk');
  return chunk.code;
}

/** Builds the test-only $10/$20 Table harness as one IIFE script; the logo is inlined as a data URL. */
export function buildTableHarness(): Promise<string> {
  return buildIife(HARNESS_ENTRY, 'TlhTableHarness');
}

/** Builds the test-only scripted-scene page (table-scenes.tsx) with the shipped CSS inlined. */
export function buildTableScenes(): Promise<string> {
  return buildIife(SCENES_ENTRY, 'TlhTableScenes');
}

/** Builds the test-only advice harness (default table, instrumented slow worker) as one IIFE script. */
export function buildAdviceHarness(): Promise<string> {
  return buildIife(ADVICE_ENTRY, 'TlhAdviceHarness');
}

/** Builds the test-only 10-max pace harness (pace-harness.tsx) as one IIFE script. */
export function buildPaceHarness(): Promise<string> {
  return buildIife(PACE_ENTRY, 'TlhPaceHarness');
}

/** Builds the test-only bot decision timing harness (bot-speed-harness.ts) as one IIFE script. */
export function buildBotSpeedHarness(): Promise<string> {
  return buildIife(BOT_SPEED_ENTRY, 'TlhBotSpeedHarness');
}

/** Builds the test-only hint timing harness (hint-speed-harness.tsx) as one IIFE script. */
export function buildHintSpeedHarness(): Promise<string> {
  return buildIife(HINT_SPEED_ENTRY, 'TlhHintSpeedHarness');
}

/** Builds the test-only review timing harness (review-speed-harness.tsx) as one IIFE script. */
export function buildReviewSpeedHarness(): Promise<string> {
  return buildIife(REVIEW_SPEED_ENTRY, 'TlhReviewSpeedHarness');
}

/** Builds the test-only Realistic-speed harness (realistic-harness.tsx) as one IIFE script. */
export function buildRealisticHarness(): Promise<string> {
  return buildIife(REALISTIC_ENTRY, 'TlhRealisticHarness');
}

/** Builds the test-only hand-records harness (records-harness.tsx) as one IIFE script. */
export function buildRecordsHarness(): Promise<string> {
  return buildIife(RECORDS_ENTRY, 'TlhRecordsHarness');
}

/** Opens `html` at HARNESS_ORIGIN/__harness/<name>, fulfilled by the test instead of the server. */
async function openHarnessPage(page: Page, name: string, html: string): Promise<void> {
  const url = `${HARNESS_ORIGIN}/__harness/${name}`;
  await page.route(url, (route) => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto(url);
}

/** Renders the harness at the app's origin with replay codes pinned to `words`. */
export async function openTableHarness(
  page: Page,
  bundle: string,
  words: readonly number[],
): Promise<void> {
  await openHarnessPage(page, 'table', HARNESS_HTML);
  await page.evaluate(stubReplayWords, words);
  await page.addScriptTag({ content: bundle });
}

/** Renders the 10-max pace harness at the app's origin with replay codes pinned to `words`. */
export async function openPaceHarness(
  page: Page,
  bundle: string,
  words: readonly number[],
): Promise<void> {
  await openHarnessPage(page, 'pace', HARNESS_HTML);
  await page.evaluate(stubReplayWords, words);
  await page.addScriptTag({ content: bundle });
}

/** The realistic-harness.tsx scenes. */
export type RealisticScene = 'six-max' | 'heads-up-all-in';

/** Renders the Realistic harness `scene` at the app's origin with replay codes pinned to `words`. */
export async function openRealisticHarness(
  page: Page,
  bundle: string,
  words: readonly number[],
  scene: RealisticScene,
): Promise<void> {
  await openHarnessPage(page, 'realistic', HARNESS_HTML);
  await page.evaluate(stubReplayWords, words);
  await page.evaluate((name) => {
    document.getElementById('root')?.setAttribute('data-scene', name);
  }, scene);
  await page.addScriptTag({ content: bundle });
}

export interface RecordsHarnessOptions {
  /** 'real' (default), 'delay' (each add waits delayMs of page time first) or 'fail' (each add rejects). */
  readonly store?: 'real' | 'delay' | 'fail';
  readonly delayMs?: number;
  /** Re-render the Table with a new onHandComplete every 100 ms. */
  readonly churn?: boolean;
  /** Auto-open the review (default true); false renders the Table with autoOpenReview={false}. */
  readonly autoOpen?: boolean;
}

/** Renders the records harness at the app's origin with every replay code pinned to `words`. */
export async function openRecordsHarness(
  page: Page,
  bundle: string,
  words: readonly number[],
  { store = 'real', delayMs = 2000, churn = false, autoOpen = true }: RecordsHarnessOptions = {},
): Promise<void> {
  await page.addInitScript(stubReplayWords, words);
  await openHarnessPage(
    page,
    'records',
    `<!doctype html><html lang="en"><head><title>Records harness</title></head><body><div id="root" data-store="${store}" data-delay-ms="${delayMs}" data-churn="${churn ? '1' : '0'}" data-auto-open="${autoOpen ? '1' : '0'}"></div></body></html>`,
  );
  // The app's styles (TASK-3.16): unstyled, an open stats panel pushes the page down under the pointer.
  await page.addStyleTag({ content: APP_CSS });
  await page.addScriptTag({ content: bundle });
  await page.getByRole('region', { name: 'Table' }).waitFor();
}

/**
 * Init script for the advice harness: creates window.__tlhAdvice and records long tasks (when supported),
 * every rAF timestamp, and seat pointerover / window resize events with their repaint time.
 */
export function instrumentAdvice(): void {
  const record: AdviceRecord = {
    hands: [],
    windows: [],
    computing: false,
    longTasks: [],
    frames: [],
    events: [],
  };
  window.__tlhAdvice = record;
  if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        record.longTasks.push({ start: entry.startTime, duration: entry.duration });
      }
    }).observe({ type: 'longtask', buffered: true });
  }
  const frame = (at: number): void => {
    record.frames.push(at);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  const onEvent = (event: Event): void => {
    const type = event.type as AdviceEvent['type'];
    if (type === 'pointerover') {
      const target = event.target;
      if (!(target instanceof Element) || target.closest('ul[aria-label="Seats"]') === null) return;
    }
    const entry: AdviceEvent = { type, at: event.timeStamp, repaint: null };
    record.events.push(entry);
    requestAnimationFrame(() =>
      requestAnimationFrame((at) => {
        entry.repaint = at;
      }),
    );
  };
  document.addEventListener('pointerover', onEvent, { capture: true });
  window.addEventListener('resize', onEvent);
}

/**
 * Init script for the hint timing harness (TASK-8.3 A-3, A-10): creates window.__tlhHintSpeed, records long
 * tasks (when supported), each click on the Hint toggle, and the first frame after its ready card appears.
 */
export function instrumentHintSpeed(): void {
  const record: HintSpeedRecord = { hints: [], longTasks: [] };
  window.__tlhHintSpeed = record;
  if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        record.longTasks.push({ start: entry.startTime, duration: entry.duration });
      }
    }).observe({ type: 'longtask', buffered: true });
  }
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      const toggle = target instanceof Element ? target.closest('button.hint-toggle') : null;
      if (toggle === null || toggle.textContent !== 'Hint') return;
      record.hints.push({
        players: Number(document.getElementById('root')?.dataset.players),
        street:
          document.querySelector('section[aria-label="Table"]')?.getAttribute('data-street') ?? '',
        clickAt: event.timeStamp,
        paintedAt: null,
      });
    },
    { capture: true },
  );
  let shown = false;
  new MutationObserver(() => {
    const present = document.querySelector('[data-part="hint-action"]') !== null;
    if (present && !shown) {
      requestAnimationFrame((at) => {
        const pending = record.hints.findLast((h) => h.paintedAt === null);
        if (pending !== undefined) pending.paintedAt = at;
      });
    }
    shown = present;
  }).observe(document, { subtree: true, childList: true });
}

/** Renders the hint timing harness at the app's origin with `players` seats (TASK-8.3 A-2). */
export async function openHintSpeedHarness(
  page: Page,
  bundle: string,
  players: number,
): Promise<void> {
  await page.addInitScript(instrumentHintSpeed);
  await openHarnessPage(
    page,
    'hint-speed',
    `<!doctype html><html lang="en"><head><title>Hint speed</title></head><body><div id="root" data-players="${players}"></div></body></html>`,
  );
  await page.addStyleTag({ content: APP_CSS });
  await page.addScriptTag({ content: bundle });
  await page.getByRole('region', { name: 'Table' }).waitFor();
}

/**
 * Init script for the review timing harness (TASK-9.8 A-3): creates window.__tlhReviewSpeed and stamps the
 * first frame after aside.review-panel appears on the last hand still waiting for it.
 */
export function instrumentReviewSpeed(): void {
  const record: ReviewSpeedRecord = { hands: [], requests: [] };
  window.__tlhReviewSpeed = record;
  let shown = false;
  new MutationObserver(() => {
    const present = document.querySelector('aside.review-panel') !== null;
    if (present && !shown) {
      requestAnimationFrame((at) => {
        const pending = record.hands.findLast((h) => h.paintedAt === null);
        if (pending !== undefined) pending.paintedAt = at;
      });
    }
    shown = present;
  }).observe(document, { subtree: true, childList: true });
}

/** Renders the review timing harness at the app's origin with `players` seats (TASK-9.8 A-2). */
export async function openReviewSpeedHarness(
  page: Page,
  bundle: string,
  players: number,
): Promise<void> {
  await page.addInitScript(instrumentReviewSpeed);
  await openHarnessPage(
    page,
    'review-speed',
    `<!doctype html><html lang="en"><head><title>Review speed</title></head><body><div id="root" data-players="${players}"></div></body></html>`,
  );
  await page.addStyleTag({ content: APP_CSS });
  await page.addScriptTag({ content: bundle });
  await page.getByRole('region', { name: 'Table' }).waitFor();
}

/**
 * Renders the advice harness at the app's origin: replay codes pinned to `words`, every bot decision
 * taking at least `slowMs` in the test-only slow worker (D-5).
 */
export async function openAdviceHarness(
  page: Page,
  bundle: string,
  words: readonly number[],
  slowMs: number,
): Promise<void> {
  await page.addInitScript(stubReplayWords, words);
  await page.addInitScript(instrumentAdvice);
  await openHarnessPage(
    page,
    'advice',
    `<!doctype html><html lang="en"><head><title>Advice harness</title></head><body><div id="root" data-slow-ms="${slowMs}"></div></body></html>`,
  );
  await page.addScriptTag({ content: bundle });
  await page.getByRole('region', { name: 'Table' }).waitFor();
}

export type TableScene =
  | 'flop-bet'
  | 'seat-1'
  | 'shown-hands'
  | 'capped-flop'
  | 'call-all-in'
  | 'raise-all-in'
  | 'bet-all-in'
  | 'side-pot-river'
  | 'side-pot-showdown'
  | 'split-side-pot'
  | 'side-pot-held'
  | 'split-side-pot-held'
  | 'ten-seat-hint'
  | 'ten-seat-review'
  | 'ten-seat-nine-rows'
  | 'ten-seat-side-pot'
  | 'nine-seat-eight-rows'
  | 'review-header'
  | 'review-shown'
  | 'review-fold-out'
  | 'review-bluff'
  | 'review-air-bluff'
  | 'review-bluff-check'
  | 'stats-20'
  | 'stats-10'
  | 'stats-9'
  | 'stats-replaced'
  | 'big-pot'
  | 'big-blind-999'
  | 'sit-and-go-dealt'
  | 'sit-and-go-empty-seat'
  | 'preflop-raise'
  | 'six-seat-bets'
  | 'ten-seat-bets'
  | 'kings-showdown'
  | 'six-seat-hint'
  | 'seven-seat-hint'
  | 'eight-seat-hint'
  | 'short-stack-hint'
  | 'five-seat-review'
  | 'six-seat-review'
  | 'eight-seat-review'
  | 'short-stack-review'
  | 'motion'
  | 'banter-2'
  | 'banter-3'
  | 'banter-4'
  | 'banter-5'
  | 'banter-6'
  | 'banter-7'
  | 'banter-8'
  | 'banter-9'
  | 'banter-10'
  | 'players-2'
  | 'players-3'
  | 'players-4'
  | 'players-5'
  | 'players-6'
  | 'players-7'
  | 'players-8'
  | 'players-9'
  | 'players-10';

/** Renders the scripted `scene` (see table-scenes.tsx) into a blank page. */
export async function openTableScene(page: Page, bundle: string, scene: TableScene): Promise<void> {
  await page.setContent(
    `<!doctype html><html lang="en"><head><title>Table scene</title></head><body><div id="root" data-scene="${scene}"></div></body></html>`,
  );
  await page.addScriptTag({ content: bundle });
  await page.getByRole('region', { name: 'Table' }).waitFor();
}
