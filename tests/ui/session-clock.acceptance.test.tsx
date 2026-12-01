// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SESSION_CONFIG, seatSession } from '../../src/table/session';
import { SessionClock } from '../../src/ui/table/SessionClock';
import { TableView } from '../../src/ui/table/Table';
import { TableScreen } from '../../src/ui/table/TableScreen';
import { useSessionClock } from '../../src/ui/table/useSessionClock';

// TASK-4.9 SPEC-06: the header clock counts only while the table is shown and the page is visible.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = (): void => undefined;

let fakeNow = 0;
const now = (): number => fakeNow;
let visibility: DocumentVisibilityState = 'visible';

function Probe({
  initialMs,
  hands,
  onClock,
}: {
  readonly initialMs: number;
  readonly hands: number;
  readonly onClock: (read: () => number) => void;
}): React.JSX.Element {
  const elapsedMs = useSessionClock(initialMs, now);
  onClock(elapsedMs);
  return <SessionClock elapsedMs={elapsedMs} hands={hands} />;
}

const mounted: { root: Root; container: HTMLElement }[] = [];

function mount(
  initialMs: number,
  hands: number,
): {
  container: HTMLElement;
  read: () => number;
  show: (hands: number) => void;
  unmount: () => void;
} {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const entry = { root, container };
  mounted.push(entry);
  let read: () => number = () => Number.NaN;
  const show = (h: number): void =>
    act(() =>
      root.render(
        <StrictMode>
          <Probe
            initialMs={initialMs}
            hands={h}
            onClock={(r) => {
              read = r;
            }}
          />
        </StrictMode>,
      ),
    );
  show(hands);
  return {
    container,
    read: () => read(),
    show,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
      mounted.splice(mounted.indexOf(entry), 1);
    },
  };
}

function setVisibility(state: DocumentVisibilityState): void {
  visibility = state;
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

const tick = (): void =>
  act(() => {
    vi.advanceTimersByTime(1000);
  });

const text = (container: HTMLElement): string | null =>
  container.querySelector('p.table-clock')?.textContent ?? null;

beforeEach(() => {
  vi.useFakeTimers();
  fakeNow = 0;
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
});

afterEach(() => {
  for (const { root, container } of mounted.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('session clock UI acceptance', () => {
  it('the header clock counts only while the table is shown and the page is visible', () => {
    // (a) A new session: 0:00, then 5:00 after 5 minutes.
    const first = mount(0, 0);
    expect(text(first.container)).toBe('Played 0:00');
    fakeNow += 300_000;
    tick();
    expect(text(first.container)).toBe('Played 5:00');

    // (b) Hidden: 10 minutes are not counted; visible again: the next minute is.
    setVisibility('hidden');
    fakeNow += 600_000;
    tick();
    expect(text(first.container)).toBe('Played 5:00');
    setVisibility('visible');
    fakeNow += 60_000;
    tick();
    expect(text(first.container)).toBe('Played 6:00');

    // (c) Unmounted (paused at Home) for 2 hours, then shown again from the value read before unmounting.
    const kept = first.read();
    expect(kept).toBe(360_000);
    first.unmount();
    fakeNow += 7_200_000;
    const second = mount(kept, 0);
    expect(text(second.container)).toBe('Played 6:00');
    second.unmount();

    // (d) A resumed session at 20 minutes: the pace shows from 10 hands complete.
    const resumed = mount(1_200_000, 30);
    expect(text(resumed.container)).toBe('Played 20:00 · 90 hands/hr');
    resumed.show(9);
    expect(text(resumed.container)).toBe('Played 20:00');

    // The Table's header holds the clock under the header line; TableView alone renders no clock.
    const screen = renderToString(<TableScreen config={DEFAULT_SESSION_CONFIG} />);
    expect(screen).toMatch(
      /<div class="table-header-info"><p class="table-header-line">[^<]*<\/p><p class="table-clock">Played 0:00<\/p><\/div>/,
    );
    const view = renderToString(<TableView table={seatSession()} onAct={noop} onLeave={noop} />);
    expect(view).not.toContain('table-clock');
    expect(view).not.toContain('table-header-info');
  });
});
