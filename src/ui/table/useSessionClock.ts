import { useCallback, useEffect, useRef } from 'react';
import { clockAt, elapsedMs, startClock, stopClock } from '../../table/session-clock';

const monotonicNow = (): number => performance.now();

/** The mounted Table's playing time (D-1, D-5): starts at `initialMs`, runs while mounted, the page is
 *  visible and not `paused` (TASK-12.3: Settings is open). Returns a stable function reading the current
 *  whole-ms total. */
export function useSessionClock(
  initialMs: number,
  now: () => number = monotonicNow,
  paused = false,
): () => number {
  const clock = useRef(clockAt(initialMs));
  const nowRef = useRef(now);
  useEffect(() => {
    nowRef.current = now;
  });
  useEffect(() => {
    const read = (): number => nowRef.current();
    const sync = (): void => {
      clock.current =
        paused || document.visibilityState === 'hidden'
          ? stopClock(clock.current, read())
          : startClock(clock.current, read());
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      clock.current = stopClock(clock.current, read());
    };
  }, [paused]);
  return useCallback(() => elapsedMs(clock.current, nowRef.current()), []);
}
