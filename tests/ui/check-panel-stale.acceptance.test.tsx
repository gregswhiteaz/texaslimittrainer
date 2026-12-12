// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HandRecordDecision } from '../../src/table/hand-record';
import type { TableState } from '../../src/table/session';
import { Table } from '../../src/ui/table/Table';
import type { TableSessionOptions } from '../../src/ui/table/useTableSession';
import { FLOP_BET } from '../support/table-scenarios';

// TASK-15.3 SPEC-06: Table's stale-hand guard (A-5) — a grade for a hand no longer on screen shows no panel.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const session = vi.hoisted(() => ({
  table: null as TableState | null,
  onDecisionGraded: undefined as TableSessionOptions['onDecisionGraded'],
}));

vi.mock('../../src/ui/table/useTableSession', () => {
  const noop = (): void => undefined;
  return {
    useTableSession: (options: TableSessionOptions) => {
      session.onDecisionGraded = options.onDecisionGraded;
      return {
        table: session.table as TableState,
        sessionId: '0123456789abcdef0123456789abcdef',
        observedCounts: () => ({}),
        observed: {},
        act: noop,
        dealNext: noop,
        rebuy: noop,
        leaving: false,
        leave: noop,
        setSpeed: noop,
        handSave: 'saved',
        retrySave: noop,
        elapsedMs: () => 0,
      };
    },
  };
});

beforeEach(() => {
  vi.useFakeTimers();
  // Reduced motion: happy-dom's Web Animations reject when the table's chip motion is cancelled.
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  } as unknown as MediaQueryList);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

/** A stored entry for a Correct preflop Fold: only the fields showsCheckPanel reads are meaningful. */
const correctFold = {
  street: 'preflop',
  action: { seat: 5, type: 'fold' },
  grade: { grade: 'correct' },
} as unknown as HandRecordDecision;

describe('check panel stale-hand guard', () => {
  it('a grade for a hand no longer on screen shows no check panel', () => {
    expect(FLOP_BET.handNumber).toBe(133);
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    const panels = () => container.querySelectorAll('.check-panel').length;
    const graded = (handNumber: number) =>
      act(() => session.onDecisionGraded?.(handNumber, 0, correctFold));

    session.table = FLOP_BET;
    act(() => root.render(<Table />));
    expect(session.onDecisionGraded).toBeTypeOf('function');

    // Control: a grade for the hand on screen shows the panel for 1000 ms.
    graded(133);
    expect(panels()).toBe(1);
    act(() => vi.advanceTimersByTime(1000));
    expect(panels()).toBe(0);

    // The table moves on to hand 134; a late grade for hand 133 shows nothing.
    session.table = { ...FLOP_BET, handNumber: 134 };
    act(() => root.render(<Table />));
    graded(133);
    expect(panels()).toBe(0);
    act(() => vi.advanceTimersByTime(0));
    expect(panels()).toBe(0);
    act(() => vi.advanceTimersByTime(1000));
    expect(panels()).toBe(0);

    // A grade for the hand now on screen still shows it.
    graded(134);
    expect(panels()).toBe(1);

    act(() => root.unmount());
  });
});
