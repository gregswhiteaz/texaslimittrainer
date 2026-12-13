// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HandRecordDecision } from '../../src/table/hand-record';
import type { TableState } from '../../src/table/session';
import { Table } from '../../src/ui/table/Table';
import type { TableSessionOptions } from '../../src/ui/table/useTableSession';
import { FLOP_BET } from '../support/table-scenarios';

// TASK-15.4 SPEC-01, SPEC-02: the check panel is announced through a polite live region (REQ-103.6).
// Harness copied from tests/ui/check-panel-stale.acceptance.test.tsx (locked).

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

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  // Reduced motion: happy-dom's Web Animations reject when the table's chip motion is cancelled.
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  } as unknown as MediaQueryList);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  session.table = FLOP_BET;
  act(() => root.render(<Table />));
});

afterEach(() => {
  act(() => root.unmount());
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

const graded = (handNumber: number) =>
  act(() => session.onDecisionGraded?.(handNumber, 0, correctFold));
const regions = () => container.querySelectorAll('.check-announcement');
const region = () => container.querySelector('.check-announcement');
const panels = () => container.querySelectorAll('.check-panel').length;

describe('check panel announcement', () => {
  it('the announcement region is polite, present and empty before any check panel', () => {
    expect(FLOP_BET.handNumber).toBe(133);
    expect(regions()).toHaveLength(1);
    const el = region() as HTMLElement;
    expect(el.getAttribute('aria-live')).toBe('polite');
    expect(el.hasAttribute('role')).toBe(false);
    expect(el.classList.contains('visually-hidden')).toBe(true);
    expect(el.closest('[aria-hidden="true"]')).toBeNull();
    expect(el.closest('.check-panel')).toBeNull();
    expect(el.textContent).toBe('');
    expect(panels()).toBe(0);
  });

  it("a Correct lone fold puts Correct fold in the polite region for the panel's 1000 ms", () => {
    const el = region();
    expect(el).not.toBeNull();
    expect(session.onDecisionGraded).toBeTypeOf('function');

    graded(133);
    expect(panels()).toBe(1);
    expect(region()).toBe(el);
    expect(el?.textContent).toBe('Correct fold');
    expect(el?.closest('.check-panel')).toBeNull();

    act(() => vi.advanceTimersByTime(999));
    expect(panels()).toBe(1);
    expect(el?.textContent).toBe('Correct fold');

    act(() => vi.advanceTimersByTime(1));
    expect(panels()).toBe(0);
    expect(regions()).toHaveLength(1);
    expect(region()).toBe(el);
    expect(el?.textContent).toBe('');

    // A second Correct fold for the hand on screen is a change again.
    graded(133);
    expect(panels()).toBe(1);
    expect(region()).toBe(el);
    expect(el?.textContent).toBe('Correct fold');
  });
});
