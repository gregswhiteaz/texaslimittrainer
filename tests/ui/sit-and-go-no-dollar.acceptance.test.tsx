import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { recommend, userAdviceOptions } from '../../src/advice/recommend';
import { replayCodeFromWords } from '../../src/engine/deck';
import { playerView } from '../../src/engine/player-view';
import type { HandState } from '../../src/engine/hand';
import { decisionRecord, handRecord, type HandRecord } from '../../src/table/hand-record';
import { hintCard, type HintCardView } from '../../src/table/hint';
import { opensReview, storedReviewEntries } from '../../src/table/review';
import {
  applyUserAction,
  completedHand,
  dealHand,
  nextHand,
  nextStep,
  seatSession,
  sitAndGoOver,
  stepBot,
  type CompletedHand,
  type TableState,
} from '../../src/table/session';
import { sessionRecord } from '../../src/table/session-record';
import { sessionReport } from '../../src/table/session-report';
import { ReportScreen } from '../../src/ui/report/ReportScreen';
import { TableView, type ReviewState } from '../../src/ui/table/Table';

// TASK-5.3 AC#5: hand h is dealt from replay code [SEED, h, 0, 0]. With the user playing the recommended
// move, seed 2 plays all 50 hands with the sit-and-go not over (the user ends on 1,810).
const SEED = 2;
const HANDS = 50;
const SESSION = '0123456789abcdef0123456789abcdef';
const STARTED = new Date('2026-11-29T10:00:00Z');

const noop = (): void => undefined;

function render(table: TableState, hint?: HintCardView, review?: ReviewState): string {
  return renderToString(
    <TableView
      table={table}
      onAct={noop}
      onLeave={noop}
      hint={hint === undefined ? null : { status: 'ready', card: hint }}
      review={review ?? null}
    />,
  ).replace(/<!-- -->/g, '');
}

describe('TASK-5.3 sit-and-go has no $ anywhere', () => {
  it('AC#5 a seeded 50-hand sit-and-go shows no $ on the table, hint card, review panel or Session Report', () => {
    const htmls: string[] = [];
    const records: HandRecord[] = [];
    let hints = 0;
    let reviews = 0;
    let hands = 0;
    let table = seatSession({ gameType: 'sit-and-go' });
    for (let h = 1; h <= HANDS; h++) {
      table = dealHand(table, replayCodeFromWords([SEED, h, 0, 0]));
      htmls.push(render(table));
      for (let step = nextStep(table); step !== 'done'; step = nextStep(table)) {
        if (step === 'bot') {
          table = stepBot(table);
        } else {
          const view = playerView(table.hand as HandState, table.config.userSeat);
          const rec = recommend(view, userAdviceOptions());
          const hinted = render(table, hintCard(rec, view, table));
          expect(hinted).toContain('id="hint-card"');
          htmls.push(hinted);
          hints++;
          table = applyUserAction(table, rec.move);
        }
        htmls.push(render(table));
      }
      const hand = completedHand(table) as CompletedHand;
      const decisions = hand.userDecisions.map(decisionRecord);
      if (opensReview(hand)) {
        const reviewed = render(table, undefined, {
          entries: storedReviewEntries(hand, decisions, 'chips'),
          open: true,
        });
        expect(reviewed).toContain('<aside class="review-panel"');
        htmls.push(reviewed);
        reviews++;
      }
      records.push(
        handRecord(
          hand,
          {
            sessionId: SESSION,
            handNumber: table.handNumber,
            config: table.config,
            completedAt: STARTED,
          },
          decisions,
        ),
      );
      hands++;
      table = nextHand(table);
    }

    expect(hands).toBe(HANDS);
    expect(sitAndGoOver(table)).toBe(false);
    expect(hints).toBeGreaterThan(0);
    expect(reviews).toBeGreaterThan(0);
    expect(htmls.some((html) => /data-part="stack">\d{1,3}(,\d{3})+</.test(html))).toBe(true);
    for (const html of htmls) expect(html).not.toContain('$');

    const session = sessionRecord(table, {
      sessionId: SESSION,
      startedAt: STARTED,
      updatedAt: STARTED,
    });
    expect(session.handsPlayed).toBe(HANDS);
    const report = renderToString(
      <ReportScreen report={sessionReport(session, STARTED, records)} />,
    ).replace(/<!-- -->/g, '');
    expect(report).toContain('W$SD');
    expect(report.replaceAll('W$SD', '')).not.toContain('$');
  }, 120_000);
});
