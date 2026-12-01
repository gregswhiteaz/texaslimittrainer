// The session's playing time and hands-per-hour pace (REQ-072.1, REQ-072.2, TASK-4.9 D-1). Pure: `now` is
// passed in by the caller.
import { nextStep, type TableState } from './session';

/** Pace is shown once this many hands are complete (REQ-072.2). */
export const PACE_MIN_HANDS = 10;

const HOUR_MS = 3_600_000;

/** Playing time so far: `baseMs` banked, plus (now − since) while running. since === null: stopped. */
export interface SessionClock {
  readonly baseMs: number;
  readonly since: number | null;
}

/** A stopped clock at `baseMs` (whole ms ≥ 0, else RangeError('Invalid playing time')). */
export function clockAt(baseMs: number): SessionClock {
  if (!Number.isSafeInteger(baseMs) || baseMs < 0) throw new RangeError('Invalid playing time');
  return { baseMs, since: null };
}

/** Running from `now`; unchanged if already running. */
export function startClock(clock: SessionClock, now: number): SessionClock {
  return clock.since === null ? { baseMs: clock.baseMs, since: now } : clock;
}

/** Stopped with the elapsed time banked (floored to whole ms); unchanged if already stopped. */
export function stopClock(clock: SessionClock, now: number): SessionClock {
  return clock.since === null ? clock : { baseMs: elapsedMs(clock, now), since: null };
}

/** Whole ms: floor(baseMs + max(0, now − since)) while running, else baseMs. */
export function elapsedMs(clock: SessionClock, now: number): number {
  return clock.since === null
    ? clock.baseMs
    : Math.floor(clock.baseMs + Math.max(0, now - clock.since));
}

/** handNumber − 1, plus 1 while the hand is done (nextStep === 'done' and hand !== null) (A-2). */
export function handsCompleted(table: TableState): number {
  const done = table.hand !== null && nextStep(table) === 'done';
  return table.handNumber - 1 + (done ? 1 : 0);
}

/** null if hands < PACE_MIN_HANDS or ms <= 0; else Math.round(hands × 3,600,000 ÷ ms). */
export function handsPerHour(hands: number, ms: number): number | null {
  if (hands < PACE_MIN_HANDS || ms <= 0) return null;
  return Math.round((hands * HOUR_MS) / ms);
}

const twoDigits = (n: number): string => String(n).padStart(2, '0');

/** "m:ss" under 1 h, "h:mm:ss" from 1 h; floored to whole seconds; ms < 0 reads as 0. */
export function clockText(ms: number): string {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const seconds = twoDigits(totalSeconds % 60);
  return hours > 0 ? `${hours}:${twoDigits(minutes)}:${seconds}` : `${minutes}:${seconds}`;
}

/** "1 h 30 min" from 1 h, else "45 min"; floored to whole minutes; ms < 0 reads as 0 (A-2). */
export function playingTimeText(ms: number): string {
  const totalMinutes = Math.floor(Math.max(0, ms) / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;
}

/** "Played 5:00", or "Played 5:00 · 120 hands/hr" once handsPerHour is non-null (D-6). */
export function sessionClockText(ms: number, hands: number): string {
  const pace = handsPerHour(hands, ms);
  const time = `Played ${clockText(ms)}`;
  return pace === null ? time : `${time} · ${pace} hands/hr`;
}
