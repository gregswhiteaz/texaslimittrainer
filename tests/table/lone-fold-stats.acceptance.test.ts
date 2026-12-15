import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { GradeResult } from '../../src/advice/grade';
import type { Recommendation } from '../../src/advice/recommend';
import type { Action } from '../../src/engine/hand';
import { formatCard } from '../../src/engine/cards';
import { replayCodeFromWords } from '../../src/engine/deck';
import { handleAdviceRequest } from '../../src/table/advice-service';
import { decisionEntry, type HandRecord } from '../../src/table/hand-record';
import {
  applyBotDecision,
  applyUserAction,
  botTurn,
  completedHand,
  countObserved,
  dealHand,
  nextHand,
  nextStep,
  seatSession,
  userActions,
  userObservedSnapshot,
  type ObservedCounts,
  type TableState,
  type UserDecision,
} from '../../src/table/session';
import { handWrite, type SessionRecord } from '../../src/table/session-record';
import {
  rateTiles,
  sessionReport,
  type ErrorCounts,
  type HintCounts,
  type RateTile,
} from '../../src/table/session-report';
import type { CategoryCount } from '../../src/stats/leaks';

/** Captured once at commit 6168bccf (v1.0.0) by this file's playSession; never regenerated (A-1). */
const fixture = JSON.parse(
  readFileSync(new URL('./lone-fold-session.v1.0.0.json', import.meta.url), 'utf8'),
) as {
  readonly capturedAt: string;
  readonly errors: ErrorCounts;
  readonly rateTiles: readonly RateTile[];
  readonly leakCounts: readonly CategoryCount[];
  readonly hints: HintCounts;
};

/** One bot step decided exactly as the worker does. */
function workerBotStep(table: TableState): TableState {
  const turn = botTurn(table);
  const response = handleAdviceRequest({
    id: 1,
    kind: 'bot',
    view: turn.view,
    style: turn.style,
    seed: turn.seed,
  });
  if (!response.ok) throw new Error(response.error.message);
  return applyBotDecision(table, turn, response.value as Action);
}

/** The worker path: the `grade` reply for the decision, converted to its stored entry. */
function workerEntry(decision: UserDecision): ReturnType<typeof decisionEntry> {
  const response = handleAdviceRequest({
    id: 1,
    kind: 'grade',
    view: decision.view,
    userAction: decision.action.type,
    ...(decision.observed === undefined ? {} : { observed: decision.observed }),
  });
  if (!response.ok) throw new Error(response.error.message);
  return decisionEntry(response.value as GradeResult<Recommendation>, decision);
}

const SESSION_ID = '0123456789abcdef0123456789abcdef';
const STARTED_AT = new Date('2026-01-01T10:00:00.000Z');

/** Hand 1: 2d 2h small-blind fold (Minor). Hand 2: Ac Ah button fold (Major). Hand 3: check or call to the end. */
const SCRIPT: readonly { readonly words: number[]; readonly fold: boolean }[] = [
  { words: [1353, 1, 2, 3], fold: true },
  { words: [830, 1, 2, 3], fold: true },
  // TASK-16.4: words [0x9e3779b9, 1, 2, 3] before a TAG semi-bluff on hand 3's flop made the user's flop a call.
  { words: [0x9e3779b9, 1, 2, 103], fold: false },
];

/** The scripted session played on the worker path and written as the app writes it (useTableSession). */
function playSession(): { records: HandRecord[]; session: SessionRecord; folds: string[] } {
  let table = seatSession({ button: 4 });
  let counts: ObservedCounts = {};
  const records: HandRecord[] = [];
  const folds: string[] = [];
  let session: SessionRecord | null = null;
  SCRIPT.forEach(({ words, fold }, i) => {
    const code = replayCodeFromWords(words);
    table = i === 0 ? dealHand(table, code) : dealHand(nextHand(table), code);
    for (;;) {
      const step = nextStep(table);
      if (step === 'bot') table = workerBotStep(table);
      else if (step === 'user') {
        const legal = userActions(table);
        const action = fold
          ? legal.find((a) => a.type === 'fold')
          : legal.find((a) => a.type === 'check' || a.type === 'call');
        if (action === undefined) throw new Error('No scripted action');
        table = applyUserAction(table, action, userObservedSnapshot(table, counts));
        if (fold) {
          const d = table.userDecisions[0] as UserDecision;
          folds.push(d.view.holeCards.map(formatCard).join(' '));
        }
      } else break;
    }
    const done = completedHand(table);
    if (done === null) throw new Error('Hand not complete');
    counts = countObserved(counts, done);
    const written = handWrite(
      table,
      {
        sessionId: SESSION_ID,
        startedAt: STARTED_AT,
        completedAt: new Date(STARTED_AT.getTime() + (i + 1) * 60_000),
        playingMs: (i + 1) * 60_000,
      },
      table.userDecisions.map(workerEntry),
      counts,
    );
    records.push(written.record);
    session = written.session;
  });
  return { records, session: session as unknown as SessionRecord, folds };
}

describe('TASK-15.2 lone fold statistics', () => {
  it('a session with a Minor and a Major lone fold reports the v1.0.0 error counts, rates and leaks', () => {
    const { records, session, folds } = playSession();
    expect(folds).toEqual(['2d 2h', 'Ac Ah']);
    expect(records.map((r) => r.decisions?.map((d) => d.grade.grade))).toEqual([
      ['minor'],
      ['major'],
      expect.any(Array),
    ]);
    const report = sessionReport(session, new Date('2026-01-01T11:00:00.000Z'), records);
    expect(fixture.capturedAt).toBe('6168bccf');
    expect(fixture.errors.major).toBeGreaterThanOrEqual(1);
    expect(fixture.errors.minor).toBeGreaterThanOrEqual(1);
    expect({
      errors: report.errors,
      rateTiles: rateTiles(report),
      leakCounts: report.leakCounts,
      hints: report.hints,
    }).toEqual({
      errors: fixture.errors,
      rateTiles: fixture.rateTiles,
      leakCounts: fixture.leakCounts,
      hints: fixture.hints,
    });
  });
});
