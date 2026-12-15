import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { parseCard, type Card } from '../../src/engine/cards';
import type { ActionRecord } from '../../src/engine/hand';
import { decisionRecord } from '../../src/table/hand-record';
import { bluffLabels, shownOpponents, storedReviewEntries } from '../../src/table/review';
import { completedHand, type CompletedHand, type TableState } from '../../src/table/session';
import { ReviewPanel } from '../../src/ui/table/ReviewPanel';
import { TableView, type ReviewState } from '../../src/ui/table/Table';
import {
  REVIEW_BEN_BLUFF_FOLDED_TO,
  REVIEW_BEN_BLUFFS,
  REVIEW_DEE_MUCKS,
} from '../support/table-scenarios';

vi.setConfig({ testTimeout: 30_000 });

const noop = (): void => undefined;

function done(table: TableState): CompletedHand {
  const hand = completedHand(table);
  if (hand === null) throw new Error('Hand not complete');
  return hand;
}

function openReview(table: TableState): ReviewState {
  const hand = done(table);
  return { entries: storedReviewEntries(hand, hand.userDecisions.map(decisionRecord)), open: true };
}

const text = (markup: string): string =>
  markup
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&#x27;/g, "'");

function panelOf(html: string): string {
  const panels = [...html.matchAll(/<aside[^>]*>(.*?)<\/aside>/gs)];
  expect(panels).toHaveLength(1);
  return panels[0]?.[1] ?? '';
}

const cards = (codes: string): Card[] => codes.split(' ').map(parseCard);
const hole = (codes: string): [Card, Card] => {
  const [a, b] = cards(codes);
  if (a === undefined || b === undefined) throw new Error(`Two cards expected: ${codes}`);
  return [a, b];
};

const river = (seat: number, type: ActionRecord['type']): ActionRecord => ({
  street: 'river',
  seat,
  type,
  amount: 4,
  added: 4,
});

/** User at seat 3; Ben (2) and Eli (5) both bet or raise the river with missed draws and show. */
const TWO_BLUFFS = {
  userSeat: 3,
  seats: [
    { seat: 2, name: 'Ben' },
    { seat: 3, name: 'You' },
    { seat: 5, name: 'Eli' },
  ],
  board: cards('Kh 7h 2c 4d Js'),
  actions: [river(2, 'bet'), river(5, 'raise'), river(2, 'call')],
  shown: {
    shown: [
      { seat: 5, holeCards: hole('6c 5d') },
      { seat: 2, holeCards: hole('Qh 9h') },
    ],
  },
};

describe('review bluff labels', () => {
  it('two labels follow the shown list in seat order as plain text', () => {
    const bluffs = bluffLabels(TWO_BLUFFS);
    expect(bluffs.map((b) => b.text)).toEqual([
      'Ben bluffed the river with a missed flush draw.',
      'Eli bluffed the river with a missed straight draw.',
    ]);
    const base = done(REVIEW_BEN_BLUFFS);
    const shown = shownOpponents({
      ...base,
      ...TWO_BLUFFS,
      seats: base.seats.map((s) => ({
        ...s,
        name: TWO_BLUFFS.seats.find((t) => t.seat === s.seat)?.name ?? s.name,
      })),
    });
    expect(shown.map((o) => o.name)).toEqual(['Eli', 'Ben']);
    expect(shown.map((o) => o.seat)).toEqual([5, 2]);

    const html = renderToString(
      <ReviewPanel handNumber={1} entries={[]} shown={shown} bluffs={bluffs} />,
    );
    const between =
      /<ul aria-label="Shown at showdown"[^>]*>.*?<\/ul>(.*?)<ol aria-label="Decisions"/s.exec(
        html,
      );
    expect(between).not.toBeNull();
    const block = between?.[1] ?? '';
    const paragraphs = [...block.matchAll(/<p([^>]*)>(.*?)<\/p>/gs)];
    expect(paragraphs.map((m) => m[0]).join('')).toBe(block);
    expect(paragraphs.map((m) => text(m[2] ?? ''))).toEqual(bluffs.map((b) => b.text));
    for (const [, attrs] of paragraphs) {
      expect(attrs).toContain('class="review-bluff"');
      expect(attrs).not.toMatch(/aria-hidden|role=|aria-label/);
    }

    const plain = renderToString(<ReviewPanel handNumber={1} entries={[]} shown={shown} />);
    expect(plain).not.toContain('review-bluff');
  });

  it('the table review shows the bluff label of the finished hand', () => {
    const render = (table: TableState): string =>
      panelOf(
        renderToString(
          <TableView table={table} onAct={noop} onLeave={noop} review={openReview(table)} />,
        ),
      );
    const panel = text(render(REVIEW_BEN_BLUFFS));
    const line = 'Ben bluffed the river with a missed flush draw.';
    expect(panel.split(line)).toHaveLength(2);
    expect(panel.indexOf('Ben showed')).toBeGreaterThanOrEqual(0);
    expect(panel.indexOf(line)).toBeGreaterThan(panel.indexOf('Ben showed'));

    expect(render(REVIEW_BEN_BLUFF_FOLDED_TO)).not.toContain('review-bluff');
    expect(render(REVIEW_DEE_MUCKS)).not.toContain('review-bluff');
  });
});
