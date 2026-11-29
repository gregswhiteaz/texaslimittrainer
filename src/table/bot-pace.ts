export interface BotActionSchedule<T> {
  /** Minimum ms from this call until apply (≥ 0, whole). */
  readonly delayMs: number;
  /** Started on the next macrotask (setTimeout 0); may resolve before or after delayMs. */
  readonly decide: () => Promise<T>;
  /** Called at most once: when decide has resolved AND delayMs has elapsed. */
  readonly apply: (value: T) => void;
  /** Called at most once, as soon as decide rejects or throws; apply is then never called. */
  readonly fail: (error: unknown) => void;
}

/**
 * Starts `decide` on the next macrotask and, in parallel, waits `delayMs` (TASK-3.18 A-1); applies the
 * decision once both are done. At delayMs 0 only the one 0 ms timer is set (Rapid, D-3). Timers are read
 * from globalThis at call time. Returns cancel(): clears both timers; afterwards neither apply nor fail is
 * called.
 */
export function scheduleBotAction<T>({
  delayMs,
  decide,
  apply,
  fail,
}: BotActionSchedule<T>): () => void {
  let cancelled = false;
  let gateOpen = delayMs === 0;
  let decided: { readonly value: T } | null = null;
  const applyWhenReady = (): void => {
    if (!cancelled && gateOpen && decided !== null) apply(decided.value);
  };
  const start = globalThis.setTimeout(() => {
    let request: Promise<T>;
    try {
      request = decide();
    } catch (error) {
      fail(error);
      return;
    }
    request.then(
      (value) => {
        decided = { value };
        applyWhenReady();
      },
      (error: unknown) => {
        if (!cancelled) fail(error);
      },
    );
  }, 0);
  const gate =
    delayMs === 0
      ? null
      : globalThis.setTimeout(() => {
          gateOpen = true;
          applyWhenReady();
        }, delayMs);
  return () => {
    cancelled = true;
    globalThis.clearTimeout(start);
    if (gate !== null) globalThis.clearTimeout(gate);
  };
}
