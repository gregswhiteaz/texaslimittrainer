import { useEffect, useState } from 'react';
import { sessionClockText } from '../../table/session-clock';

/** The header clock line (TASK-4.9 D-2): the playing time, and the pace once 10 hands are complete. Only this
 *  line re-renders each second (A-6); plain text, no live region (A-7). The time is read on every render. */
export function SessionClock({
  elapsedMs,
  hands,
  ticking = true,
}: {
  readonly elapsedMs: () => number;
  readonly hands: number;
  /** false while a bot action is scheduled: no refresh timer then, so the clock never adds a timer between a
   *  bot's action and the next bot's decision request; the Table re-renders with each bot action instead. */
  readonly ticking?: boolean;
}): React.JSX.Element {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!ticking) return undefined;
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [ticking]);
  return <p className="table-clock">{sessionClockText(elapsedMs(), hands)}</p>;
}
