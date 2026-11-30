import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { replayCodeFromWords } from '../../src/engine/deck';
import { opensReview } from '../../src/table/review';
import {
  completedHand,
  seatSession,
  sitAndGoFinishingPosition,
  sitAndGoOver,
  type CompletedHand,
  type TableState,
} from '../../src/table/session';
import { parseSessionRecord, sessionRecord } from '../../src/table/session-record';
import { TableView, type ReviewState } from '../../src/ui/table/Table';
import { playHand } from '../support/session-play';
import { sitAndGoFinished } from '../support/table-scenarios';

// TASK-5.8: on a finished sit-and-go with the review held, the next-hand control reads See results
// (REQ-008.9, REQ-008.11).

const noop = (): void => undefined;
const HELD: ReviewState = { entries: [], open: true };
const CLOSED: ReviewState = { entries: [], open: false };
const SEE_RESULTS = '<button type="button" class="deal-next">See results</button>';
const DEAL_NEXT = '<button type="button" class="deal-next">Deal next hand</button>';

/** The e2e seeds (A-3), button 6, hand 30, with their pinned replay words. */
const BUST_SEED = { stacks: { 4: 4000, 5: 120, 6: 4880 }, words: [1, 1, 2, 3], position: 3 };
const WIN_SEED = { stacks: { 5: 8940, 6: 60 }, words: [1, 4, 2, 3], position: 1 };

const render = (table: TableState, review: ReviewState | null, leaving = false): string =>
  renderToString(
    <TableView
      table={table}
      onAct={noop}
      onLeave={noop}
      onHome={noop}
      review={review}
      onDealNext={noop}
      onSeeResults={noop}
      onRebuy={noop}
      leaving={leaving}
    />,
  );

const countOf = (html: string, part: string): number => html.split(part).length - 1;

function seeded(stacks: Readonly<Record<number, number>>): TableState {
  const seated = seatSession({ gameType: 'sit-and-go', players: 6 });
  return {
    ...seated,
    stacks: seated.stacks.map(({ seat }) => ({ seat, stack: stacks[seat] ?? 0 })),
    button: 6,
    handNumber: 30,
  };
}

describe('sit-and-go see results acceptance', () => {
  it('a held review after a sit-and-go bust shows See results and no Deal next hand or Continue, also after Close', () => {
    const done = sitAndGoFinished([0, 0, 0, 4210, 0, 4790]);
    const held = render(done, HELD);
    expect(countOf(held, SEE_RESULTS)).toBe(1);
    expect(held).not.toContain('Deal next hand');
    expect(held).not.toContain('>Continue<');
    expect(held).not.toContain('<dialog');

    const closed = render(done, CLOSED);
    expect(countOf(closed, SEE_RESULTS)).toBe(1);
    expect(closed).not.toContain('<aside');
    expect(closed).not.toContain('Deal next hand');
    expect(closed).not.toContain('>Continue<');
    expect(closed).not.toContain('<dialog');

    const cleared = render(done, null);
    expect(cleared).not.toContain('deal-next');
    expect(cleared).not.toContain('See results');

    expect(render(done, HELD, true)).not.toContain('See results');
  });

  it('a held review after winning every chip shows See results', () => {
    const done = sitAndGoFinished([0, 0, 0, 0, 9000, 0]);
    for (const review of [HELD, CLOSED]) {
      const html = render(done, review);
      expect(countOf(html, SEE_RESULTS)).toBe(1);
      expect(html).not.toContain('Deal next hand');
      expect(html).not.toContain('>Continue<');
    }
  });

  it('a held review with the user on 1 chip or more shows Deal next hand', () => {
    for (const stacks of [
      [0, 2000, 1500, 1500, 1, 3999],
      [0, 0, 0, 0, 1, 8999],
      [1500, 1500, 1500, 1500, 1500, 1500],
    ]) {
      const html = render(sitAndGoFinished(stacks), HELD);
      expect(countOf(html, DEAL_NEXT), `${stacks}`).toBe(1);
      expect(html, `${stacks}`).not.toContain('See results');
    }
  });

  it('the e2e seeds open the review and bust the user 3rd of 6 or win 1st of 6', () => {
    const meta = {
      sessionId: 'e'.repeat(32),
      startedAt: new Date('2026-11-29T10:00:00Z'),
      updatedAt: new Date('2026-11-29T10:00:00Z'),
    };
    for (const { stacks, words, position } of [BUST_SEED, WIN_SEED]) {
      const seed = seeded(stacks);
      expect(parseSessionRecord(sessionRecord(seed, meta))).toEqual(sessionRecord(seed, meta));

      const done = playHand(seed, replayCodeFromWords(words));
      expect(opensReview(completedHand(done) as CompletedHand)).toBe(true);
      expect(sitAndGoOver(done)).toBe(true);
      expect(sitAndGoFinishingPosition(done)).toBe(position);
    }
  });
});
