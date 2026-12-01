import { useCallback, useEffect, useRef } from 'react';
import { clockAt, elapsedMs, startClock, stopClock } from '../../table/session-clock';

const monotonicNow = (): number => performance.now();

/** The mounted Table's playing time (D-1, D-5): starts at `initialMs`, runs while mounted and the page is
 *  visible. Returns a stable function reading the current whole-ms total. */
export function useSessionClock(initialMs: number, now: () => number = monotonicNow): () => number {
  const clock = useRef(clockAt(initialMs));
  const nowRef = useRef(now);
  useEffect(() => {
    nowRef.current = now;
  });
  useEffect(() => {
    const read = (): number => nowRef.current();
    if (document.visibilityState !== 'hidden') clock.current = startClock(clock.current, read());
    const onVisibility = (): void => {
      clock.current =
        document.visibilityState === 'hidden'
          ? stopClock(clock.current, read())
          : startClock(clock.current, read());
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clock.current = stopClock(clock.current, read());
    };
  }, []);
  return useCallback(() => elapsedMs(clock.current, nowRef.current()), []);
}
