import { useCallback, useEffect, useRef, useState } from 'react';
import { CHECK_PANEL_MS } from '../../table/check-panel';
import { holdWait, type RunningWait } from '../../table/frozen-wait';

/** The check panel's visibility: show() makes it visible at once and (re)starts a CHECK_PANEL_MS timer that hides
 *  it. While `paused` (TASK-15.5: Settings is open) no timer runs and the time left is kept; when `paused` turns
 *  off, the panel hides after exactly that time left. No timer runs while hidden or after unmount. `now` is the
 *  monotonic time source (default performance.now()). */
export function useCheckPanel(
  paused = false,
  now: () => number = () => performance.now(),
): { readonly visible: boolean; readonly show: () => void } {
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const running = useRef<RunningWait | null>(null);
  // The time left while visible and paused.
  const leftMs = useRef<number | null>(null);
  const pausedRef = useRef(paused);
  const nowRef = useRef(now);

  const start = useCallback((delayMs: number) => {
    running.current = { handNumber: 0, startedAt: nowRef.current(), delayMs };
    leftMs.current = null;
    timer.current = setTimeout(() => {
      timer.current = null;
      running.current = null;
      setVisible(false);
    }, delayMs);
  }, []);

  const show = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    running.current = null;
    setVisible(true);
    if (pausedRef.current) leftMs.current = CHECK_PANEL_MS;
    else start(CHECK_PANEL_MS);
  }, [start]);

  useEffect(() => {
    nowRef.current = now;
  }, [now]);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused && running.current !== null) {
      leftMs.current = holdWait(running.current, nowRef.current()).leftMs;
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
      running.current = null;
    } else if (!paused && leftMs.current !== null) {
      start(leftMs.current);
    }
  }, [paused, start]);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  return { visible, show };
}
