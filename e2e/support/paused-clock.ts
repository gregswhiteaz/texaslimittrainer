import type { Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './axe';

interface CounterWindow {
  __workerRequestsInFlight?: () => number;
}

/**
 * Init script: wraps window.Worker to count requests in flight (postMessage calls minus message events,
 * per worker, never below 0; a terminated worker stops counting). Read by settle through
 * window.__workerRequestsInFlight().
 */
export function countWorkerRequests(): void {
  const RealWorker = window.Worker;
  const live = new Map<Worker, number>();
  (window as CounterWindow).__workerRequestsInFlight = () =>
    [...live.values()].reduce((sum, count) => sum + count, 0);
  class CountedWorker extends RealWorker {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options);
      live.set(this, 0);
      this.addEventListener('message', () => {
        if (live.has(this)) live.set(this, Math.max(0, (live.get(this) ?? 0) - 1));
      });
    }
    override postMessage(
      message: unknown,
      transferOrOptions?: Transferable[] | StructuredSerializeOptions,
    ): void {
      if (live.has(this)) live.set(this, (live.get(this) ?? 0) + 1);
      super.postMessage(message, transferOrOptions as StructuredSerializeOptions);
    }
    override terminate(): void {
      live.delete(this);
      super.terminate();
    }
  }
  window.Worker = CountedWorker;
}

/** Runs in the page: three chained MessageChannel tasks (React's commit and passive effects), then the count. */
function flushAndCount(): Promise<number> {
  return new Promise((resolve) => {
    let hops = 3;
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      if (--hops > 0) channel.port2.postMessage(0);
      else resolve((window as CounterWindow).__workerRequestsInFlight?.() ?? 0);
    };
    channel.port2.postMessage(0);
  });
}

/** Runs the page's queued React work (three MessageChannel hops) without fake time or a worker wait. */
export async function flush(page: Page): Promise<void> {
  await page.evaluate(flushAndCount);
}

/**
 * Waits in real time, without advancing the fake clock, until no worker request is in flight and React
 * has committed the replies. Gives up silently after `maxRealMs` so a held or silent worker cannot hang
 * a test.
 */
export async function settle(page: Page, maxRealMs = 2000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < maxRealMs) {
    if ((await page.evaluate(flushAndCount)) === 0) return;
  }
}

/**
 * Fake timers that only advance through clock.runFor (no timer runs until then), plus the worker-request
 * counter that settle reads.
 */
export async function installPausedClock(page: Page): Promise<void> {
  // Opt-in forced lag (`TLH_E2E_MC_LAG=<ms>`), so a locked spec can be run unchanged under a slow page.
  const lag = Number(process.env.TLH_E2E_MC_LAG);
  if (Number.isInteger(lag) && lag > 0) await page.addInitScript(delayMessageChannels, lag);
  await page.addInitScript(countWorkerRequests);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}

/**
 * clock.runFor(1000) in 50 ms slices: React commits in a real (unfaked) task, so each bot timer is
 * scheduled only after the previous slice returns.
 */
export async function runFor1000(page: Page): Promise<void> {
  for (let ms = 0; ms < 1000; ms += 50) await page.clock.runFor(50);
}

export async function slices(page: Page, count: number): Promise<void> {
  for (let slice = 0; slice < count; slice++) await page.clock.runFor(50);
}

/**
 * Under a paused clock: runs 50 ms fake slices until `check` returns a truthy value, and returns it. Each
 * slice waits for the previous one, so a bot timer set after a real-time worker reply still gets its turn.
 * Throws `${label} after … ms fake / … ms real` past either bound; real time uses Node's clock, which the
 * page clock does not fake.
 */
export async function runUntil<T>(
  page: Page,
  check: () => Promise<T | null>,
  {
    maxFakeMs = 600_000,
    maxRealMs = 10_000,
    label = 'runUntil: condition not met',
  }: { maxFakeMs?: number; maxRealMs?: number; label?: string } = {},
): Promise<T> {
  const start = Date.now();
  let fake = 0;
  for (;;) {
    const result = await check();
    if (result) return result;
    const real = Date.now() - start;
    if (fake >= maxFakeMs || real >= maxRealMs) {
      // A render queued by the last slice may run after runFor returns: let it land, then check once more.
      await flush(page);
      const last = await check();
      if (last) return last;
      throw new Error(`${label} after ${fake} ms fake / ${real} ms real`);
    }
    await page.clock.runFor(50);
    fake += 50;
  }
}

/**
 * Runs 50 ms slices until `done` holds; returns whether it did. With `max`, at most `max` slices; without,
 * runUntil's fake and real-time bounds (throws past them). Each check runs after settle, so a worker reply
 * cannot land in real time between a check and the next slice.
 */
export async function slicesUntil(
  page: Page,
  done: () => Promise<boolean>,
  max?: number,
): Promise<boolean> {
  const settledDone = async () => {
    await settle(page);
    return done();
  };
  if (max === undefined) return runUntil(page, settledDone);
  for (let slice = 0; slice < max; slice++) {
    if (await settledDone()) return true;
    await page.clock.runFor(50);
  }
  return settledDone();
}

/** runUntil a Your actions button is enabled. */
export async function runUntilMyTurn(
  page: Page,
  bounds: { maxFakeMs?: number; maxRealMs?: number } = {},
): Promise<void> {
  const enabled = page.locator('[aria-label="Your actions"] button:not(:disabled)');
  await runUntil(page, async () => (await enabled.count()) > 0, {
    ...bounds,
    label: 'runUntilMyTurn: not my turn',
  });
  // The turn's passive effects (e.g. the session clock's interval) run a task after the buttons commit.
  await flush(page);
}

/**
 * Init script (page.addInitScript(delayWorkerReplies, ms)): every `message` event from a Worker the page
 * creates is held back and dispatched again after `ms` real milliseconds, in arrival order. The delay
 * runs in a blob worker, whose timers the page clock does not touch.
 */
export function delayWorkerReplies(ms: number): void {
  const RealWorker = window.Worker;
  const source = `onmessage = (e) => setTimeout(() => postMessage(e.data), ${Number(ms)});`;
  const timer = new RealWorker(
    URL.createObjectURL(new Blob([source], { type: 'text/javascript' })),
  );
  const held = new Map<number, () => void>();
  const released = new WeakSet<Event>();
  let next = 1;
  timer.onmessage = ({ data }: MessageEvent<number>) => {
    const deliver = held.get(data);
    held.delete(data);
    deliver?.();
  };
  class DelayedWorker extends RealWorker {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options);
      this.addEventListener('message', (event) => {
        if (released.has(event)) return;
        event.stopImmediatePropagation();
        const id = next++;
        held.set(id, () => {
          const again = new MessageEvent('message', { data: event.data });
          released.add(again);
          this.dispatchEvent(again);
        });
        timer.postMessage(id);
      });
    }
  }
  window.Worker = DelayedWorker;
}

/**
 * Init script (page.addInitScript(delayMessageChannels, ms)): a slow page task queue. Every message posted
 * on a MessageChannel port the page creates is delivered `ms` real milliseconds late, in posting order. The
 * delay runs in a blob worker, whose timers the page clock does not touch.
 */
export function delayMessageChannels(ms: number): void {
  const RealMessageChannel = window.MessageChannel;
  const source = `onmessage = (e) => setTimeout(() => postMessage(e.data), ${Number(ms)});`;
  const timer = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
  const held = new Map<number, () => void>();
  let next = 1;
  timer.onmessage = ({ data }: MessageEvent<number>) => {
    const deliver = held.get(data);
    held.delete(data);
    deliver?.();
  };
  class DelayedMessageChannel extends RealMessageChannel {
    constructor() {
      super();
      for (const port of [this.port1, this.port2]) {
        const post = port.postMessage.bind(port) as (...args: unknown[]) => void;
        port.postMessage = (...args: unknown[]) => {
          const id = next++;
          held.set(id, () => post(...args));
          timer.postMessage(id);
        };
      }
    }
  }
  window.MessageChannel = DelayedMessageChannel;
}

interface TimerWindow {
  __pausedTimers?: [typeof setTimeout, typeof clearTimeout];
  __axeTimerWorker?: Worker;
}

/** Runs in the page: real timers from a Web Worker (untouched by the fake clock) for axe. */
function useWorkerTimers(): void {
  const source =
    'const t = new Map(); onmessage = ({ data: [id, ms] }) => { if (ms === null) { clearTimeout(t.get(id)); t.delete(id); } else t.set(id, setTimeout(() => { t.delete(id); postMessage(id); }, ms)); };';
  const worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
  const callbacks = new Map<number, () => void>();
  let next = 1;
  worker.onmessage = ({ data }: MessageEvent<number>) => {
    const callback = callbacks.get(data);
    callbacks.delete(data);
    callback?.();
  };
  (window as TimerWindow).__pausedTimers = [window.setTimeout, window.clearTimeout];
  (window as TimerWindow).__axeTimerWorker = worker;
  window.setTimeout = ((callback: (...args: unknown[]) => void, ms = 0, ...args: unknown[]) => {
    const id = next++;
    callbacks.set(id, () => callback(...args));
    worker.postMessage([id, Number(ms) || 0]);
    return id;
  }) as typeof setTimeout;
  window.clearTimeout = ((id: number) => {
    callbacks.delete(id);
    worker.postMessage([id, null]);
  }) as typeof clearTimeout;
}

/** Also terminates the timer worker, so its unanswered clear/cancelled posts leave the in-flight count. */
function restorePausedTimers(): void {
  const timers = (window as TimerWindow).__pausedTimers;
  if (timers) [window.setTimeout, window.clearTimeout] = timers;
  (window as TimerWindow).__axeTimerWorker?.terminate();
  delete (window as TimerWindow).__axeTimerWorker;
}

/** axe needs running timers; under the paused clock it gets worker timers for the duration of the scan.
 *  Run it only where nothing is due (Home, or the user's turn). Copied from e2e/resume.spec.ts (locked). */
export async function axeWithPausedClock(page: Page): Promise<void> {
  await page.evaluate(useWorkerTimers);
  try {
    await expectNoSeriousAxeViolations(page);
  } finally {
    await page.evaluate(restorePausedTimers);
  }
}
