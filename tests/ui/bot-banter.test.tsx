// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { replayCodeFromWords } from '../../src/engine/deck';
import { legalActions, type HandState } from '../../src/engine/hand';
import type { BanterWords } from '../../src/table/banter';
import { applyUserAction, type TableState } from '../../src/table/session';
import { TableView } from '../../src/ui/table/Table';
import { useBanter, type SeatBubble } from '../../src/ui/table/useBanter';
import { FLOP_BET, userTableAfter } from '../support/table-scenarios';

// TASK-12.8: with Bot banter off, useBanter shows no bubble and starts no timer; turning it back on applies only
// from the next table event.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = (): void => undefined;
const ALWAYS_SPEAK = (): BanterWords => () => () => 0;

const CAL_MOVES =
  '3:raise 4:call 5:call 6:call 1:call 2:call 1:check 2:check 3:bet 4:call 5:call 6:call 1:fold 2:fold 3:bet 4:call 5:fold 6:fold 3:bet 4:fold'.split(
    ' ',
  );
/** Every state of the scripted hand in which Cal (seat 3) wins $80 uncontested: a `won` trigger at the end. */
const CAL_STATES = CAL_MOVES.map((_, i) => userTableAfter({}, CAL_MOVES.slice(0, i + 1).join(' ')));
const CAL_80 = CAL_STATES[CAL_STATES.length - 1] as TableState;
/** CAL_80 as hand `n`, with its own replay code. */
const calAt = (n: number): TableState => ({
  ...CAL_80,
  handNumber: n,
  replayCode: replayCodeFromWords([0x4a5e, 4, 8, n]),
});

/** The user (seat 5) raises Ben's (seat 2) flop bet: a `raised` trigger. */
function userRaises(t: TableState): TableState {
  const raise = legalActions(t.hand as HandState).find((a) => a.type === 'raise');
  if (raise === undefined) throw new Error('No raise');
  return applyUserAction(t, raise);
}

function Probe({
  table,
  enabled,
  onBubbles,
}: {
  readonly table: TableState;
  readonly enabled: boolean;
  readonly onBubbles: (bubbles: readonly SeatBubble[]) => void;
}): React.JSX.Element {
  const bubbles = useBanter(table, ALWAYS_SPEAK, false, enabled);
  onBubbles(bubbles);
  return <TableView table={table} bubbles={bubbles} onAct={noop} onLeave={noop} />;
}

const mounted: { root: Root; container: HTMLElement }[] = [];

function mount(): {
  show: (t: TableState, enabled: boolean) => void;
  returned: (readonly SeatBubble[])[];
  container: HTMLElement;
} {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  const returned: (readonly SeatBubble[])[] = [];
  const show = (t: TableState, enabled: boolean): void =>
    act(() =>
      root.render(
        <StrictMode>
          <Probe table={t} enabled={enabled} onBubbles={(b) => returned.push(b)} />
        </StrictMode>,
      ),
    );
  return { show, returned, container };
}

const calBubble = (container: HTMLElement) =>
  container.querySelector('p.banter-bubble[data-banter-seat="3"]');
const bubbleCount = (container: HTMLElement) => container.querySelectorAll('.banter-bubble').length;

beforeEach(() => {
  vi.useFakeTimers();
  // Reduced motion: happy-dom's Web Animations reject when the table's chip motion is cancelled.
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: true,
    addEventListener: noop,
    removeEventListener: noop,
  } as unknown as MediaQueryList);
});

afterEach(() => {
  for (const { root, container } of mounted.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useBanter with Bot banter off', () => {
  it('with banter off no state of a hand shows a bubble or starts a timer', () => {
    const hands = [CAL_STATES, [FLOP_BET, userRaises(FLOP_BET)]];
    for (const states of hands) {
      const off = mount();
      for (const t of states) {
        off.show(t, false);
        expect(bubbleCount(off.container)).toBe(0);
        expect(vi.getTimerCount()).toBe(0);
      }
      expect(off.returned.length).toBeGreaterThan(0);
      for (const bubbles of off.returned) expect(bubbles).toEqual([]);

      const on = mount();
      let shown = 0;
      for (const t of states) {
        on.show(t, true);
        shown = Math.max(shown, bubbleCount(on.container));
      }
      expect(shown).toBeGreaterThan(0);
      act(() => vi.advanceTimersByTime(3000));
    }
  });

  it('turning banter off hides a shown bubble and turning it on shows only later events', () => {
    const live = mount();
    live.show(calAt(40), true);
    expect(calBubble(live.container)).not.toBeNull();
    expect(vi.getTimerCount()).toBe(1);
    live.show(calAt(40), false);
    expect(bubbleCount(live.container)).toBe(0);
    expect(vi.getTimerCount()).toBe(0);

    const later = mount();
    later.show(calAt(40), false);
    expect(bubbleCount(later.container)).toBe(0);
    later.show(calAt(40), true);
    expect(bubbleCount(later.container)).toBe(0);
    later.show(calAt(41), true);
    expect(calBubble(later.container)).not.toBeNull();

    const control = mount();
    control.show(calAt(40), true);
    expect(calBubble(control.container)).not.toBeNull();
    act(() => vi.advanceTimersByTime(3000));
    control.show(calAt(41), true);
    expect(bubbleCount(control.container)).toBe(0);
  });
});
