// TASK-12.3 D-4: the done-step wait (next hand or sit-and-go end) kept across a Settings freeze. Pure: `now`
// is passed in by the caller.

/** A wait scheduled at `startedAt` for `delayMs`, after hand `handNumber`. */
export interface RunningWait {
  readonly handNumber: number;
  readonly startedAt: number;
  readonly delayMs: number;
}

/** The part of hand `handNumber`'s wait still to run when it was held. */
export interface HeldWait {
  readonly handNumber: number;
  readonly leftMs: number;
}

/** The wait held at `now`: leftMs = max(0, delayMs − (now − startedAt)), whole ms (Math.ceil). */
export function holdWait(running: RunningWait, now: number): HeldWait {
  return {
    handNumber: running.handNumber,
    leftMs: Math.max(0, Math.ceil(running.delayMs - (now - running.startedAt))),
  };
}

/** The delay to schedule for `handNumber`: held.leftMs if held is for that hand, else fullDelayMs. */
export function resumeDelay(
  held: HeldWait | null,
  handNumber: number,
  fullDelayMs: number,
): number {
  return held !== null && held.handNumber === handNumber ? held.leftMs : fullDelayMs;
}
