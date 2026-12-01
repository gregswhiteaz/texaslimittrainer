// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextStep } from '../../src/table/session';
import { SessionClock } from '../../src/ui/table/SessionClock';
import { clockTicking } from '../../src/ui/table/Table';
import { useSessionClock } from '../../src/ui/table/useSessionClock';

// TASK-12.3 SPEC-11: the header clock's refresh timer and its time stop while frozen and resume after.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let fakeNow = 0;
const now = (): number => fakeNow;
let visibility: DocumentVisibilityState = 'visible';
let root: Root | null = null;
let container: HTMLElement | null = null;

function render(element: React.JSX.Element): void {
  if (container === null) {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  }
  const target = root as Root;
  act(() => target.render(element));
}

function PausedProbe({
  paused,
  onClock,
}: {
  readonly paused: boolean;
  readonly onClock: (read: () => number) => void;
}): null {
  onClock(useSessionClock(600_000, now, paused));
  return null;
}

function setVisibility(state: DocumentVisibilityState): void {
  visibility = state;
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

const text = (): string | null => container?.querySelector('p.table-clock')?.textContent ?? null;

beforeEach(() => {
  vi.useFakeTimers();
  fakeNow = 0;
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
});

afterEach(() => {
  if (root !== null) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('session clock freeze', () => {
  it('the clock refresh stops while ticking is off or settings is open and resumes after', () => {
    // (a) ticking off: no refresh timer, so the shown time does not advance until ticking resumes.
    const elapsed = (): number => fakeNow;
    render(<SessionClock elapsedMs={elapsed} hands={0} ticking={false} />);
    expect(vi.getTimerCount()).toBe(0);
    expect(text()).toBe('Played 0:00');
    fakeNow += 5_000;
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(text()).toBe('Played 0:00');
    render(<SessionClock elapsedMs={elapsed} hands={0} ticking={true} />);
    expect(vi.getTimerCount()).toBe(1);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(text()).toBe('Played 0:05');
    act(() => root?.unmount());
    root = null;

    // (b) paused: the playing time stops, also across a hidden → visible change, and resumes after.
    container?.remove();
    container = null;
    fakeNow = 0;
    let read: () => number = () => Number.NaN;
    const onClock = (r: () => number): void => {
      read = r;
    };
    render(<PausedProbe paused={false} onClock={onClock} />);
    fakeNow += 60_000;
    expect(read()).toBe(660_000);
    render(<PausedProbe paused={true} onClock={onClock} />);
    fakeNow += 30_000;
    setVisibility('hidden');
    setVisibility('visible');
    fakeNow += 30_000;
    expect(read()).toBe(660_000);
    render(<PausedProbe paused={false} onClock={onClock} />);
    fakeNow += 1_000;
    expect(read()).toBe(661_000);

    // (c) clockTicking: never while settings is open; otherwise as before (TASK-4.9).
    const steps: readonly NextStep[] = ['deal', 'bot', 'user', 'done', 'rebuy', 'over'];
    for (const step of steps) {
      for (const prompting of [false, true]) {
        expect(clockTicking(step, prompting, true)).toBe(false);
        expect(clockTicking(step, prompting, false)).toBe(prompting || step !== 'bot');
      }
    }
  });
});
