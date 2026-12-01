import { useEffect, useState } from 'react';
import { sessionClockText } from '../../table/session-clock';

/** The header clock line (TASK-4.9 D-2): the playing time, and the pace once 10 hands are complete. Only this
 *  line re-renders each second (A-6); plain text, no live region (A-7). */
export function SessionClock({
  elapsedMs,
  hands,
}: {
  readonly elapsedMs: () => number;
  readonly hands: number;
}): React.JSX.Element {
  const [ms, setMs] = useState(elapsedMs);
  useEffect(() => {
    const timer = setInterval(() => setMs(elapsedMs()), 1000);
    return () => clearInterval(timer);
  }, [elapsedMs]);
  return <p className="table-clock">{sessionClockText(ms, hands)}</p>;
}
