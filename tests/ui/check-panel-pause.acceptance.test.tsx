// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCheckPanel } from '../../src/ui/table/useCheckPanel';

// TASK-15.5: the check panel's 1.0 s pauses while Settings is open and resumes with the time left.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Panel {
  visible: boolean;
  show: () => void;
}

let fakeNow = 0;
const now = (): number => fakeNow;
let seen: Panel[] = [];
let root: Root | null = null;

function Probe({ paused }: { readonly paused: boolean }): null {
  seen.push(useCheckPanel(paused, now));
  return null;
}

function BareProbe(): null {
  seen.push(useCheckPanel());
  return null;
}

function render(paused?: boolean): void {
  if (root === null) {
    const container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  }
  const target = root;
  act(() =>
    target.render(
      <StrictMode>{paused === undefined ? <BareProbe /> : <Probe paused={paused} />}</StrictMode>,
    ),
  );
}

function unmount(): void {
  const target = root;
  if (target !== null) act(() => target.unmount());
  root = null;
}

const latest = (): Panel => seen.at(-1) as Panel;

/** Advances the fake clock and the fake timers together. */
function advance(ms: number): void {
  fakeNow += ms;
  act(() => vi.advanceTimersByTime(ms));
}

beforeEach(() => {
  vi.useFakeTimers();
  fakeNow = 0;
  seen = [];
});

afterEach(() => {
  unmount();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('check panel pause', () => {
  it('the check panel keeps its time left while settings is open and hides after exactly that time once it closes', () => {
    render(false);
    const show = latest().show;
    act(() => show());
    expect(latest().visible).toBe(true);
    advance(400);
    render(true);
    expect(latest().visible).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    advance(3000);
    expect(latest().visible).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    render(false);
    expect(vi.getTimerCount()).toBe(1);
    advance(599);
    expect(latest().visible).toBe(true);
    advance(1);
    expect(latest().visible).toBe(false);
    expect(vi.getTimerCount()).toBe(0);

    // Two pauses: show at 0, pause at 300, resume at 1300, pause at 1600, resume at 5000 → hidden at 5400.
    fakeNow = 0;
    act(() => show());
    advance(300);
    render(true);
    advance(1000);
    render(false);
    advance(300);
    render(true);
    advance(3400);
    render(false);
    expect(fakeNow).toBe(5000);
    advance(399);
    expect(latest().visible).toBe(true);
    advance(1);
    expect(latest().visible).toBe(false);
    expect(vi.getTimerCount()).toBe(0);

    for (const panel of seen) expect(panel.show).toBe(show);
  });

  it('the check panel starts paused when shown under settings, ignores pauses while hidden and restarts on a new show', () => {
    // (a) shown while paused: the full 1000 ms runs after the unpause.
    render(true);
    const show = latest().show;
    act(() => show());
    expect(latest().visible).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    advance(5000);
    expect(latest().visible).toBe(true);
    render(false);
    advance(999);
    expect(latest().visible).toBe(true);
    advance(1);
    expect(latest().visible).toBe(false);
    expect(vi.getTimerCount()).toBe(0);

    // (b) pauses while hidden set no timer.
    for (const paused of [true, false, true, false]) {
      render(paused);
      expect(vi.getTimerCount()).toBe(0);
      expect(latest().visible).toBe(false);
    }

    // (c) a new show after a pause restarts the full time.
    act(() => show());
    advance(300);
    render(true);
    render(false);
    act(() => show());
    advance(999);
    expect(latest().visible).toBe(true);
    advance(1);
    expect(latest().visible).toBe(false);
    expect(vi.getTimerCount()).toBe(0);

    // (d) unmount while paused, or while running, leaves no timer.
    act(() => show());
    render(true);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    render(false);
    act(() => latest().show());
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);

    // (e) no arguments behaves as not paused.
    render();
    act(() => latest().show());
    advance(999);
    expect(latest().visible).toBe(true);
    advance(1);
    expect(latest().visible).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
