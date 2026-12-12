import type { HandRecordDecision } from './hand-record';

/** REQ-103.3: how long the check panel stays visible. */
export const CHECK_PANEL_MS = 1000;

/** REQ-103.1/.11: true iff `decision` is the hand's first user decision (index 0), a preflop Fold, graded Correct. */
export function showsCheckPanel(index: number, decision: HandRecordDecision): boolean {
  return (
    index === 0 &&
    decision.street === 'preflop' &&
    decision.action.type === 'fold' &&
    decision.grade.grade === 'correct'
  );
}
