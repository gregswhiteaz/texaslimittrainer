import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { decisionRecord } from '../../src/table/hand-record';
import { storedReviewEntries } from '../../src/table/review';
import { completedHand, type TableState } from '../../src/table/session';
import { ReviewPanel } from '../../src/ui/table/ReviewPanel';
import { REVIEW_DECK, userTableAfter } from '../support/table-scenarios';

vi.setConfig({ testTimeout: 30_000 });

function render(table: TableState): string {
  const hand = completedHand(table);
  if (hand === null) throw new Error('Hand not complete');
  const entries = storedReviewEntries(hand, hand.userDecisions.map(decisionRecord));
  return renderToString(<ReviewPanel handNumber={1} entries={entries} />);
}

const text = (markup: string): string =>
  markup
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&#x27;/g, "'");

function entriesOf(html: string, street: string): string[] {
  return [...html.matchAll(/<li[^>]*data-street="([a-z]+)"[^>]*>(.*?)<\/li>/gs)]
    .filter((m) => m[1] === street)
    .map((m) => m[2] ?? '');
}

/** The entry's tip texts; a tip must be the element right after the explanation. */
function tipsOf(entry: string): string[] {
  const tips = [...entry.matchAll(/<p data-part="bluff-check">(.*?)<\/p>/gs)].map((m) =>
    text(m[1] ?? ''),
  );
  if (tips.length > 0) {
    const pair = /<p data-part="explanation">.*?<\/p>(<[^>]*>)/s.exec(entry);
    expect(pair?.[1]).toBe('<p data-part="bluff-check">');
  }
  return tips;
}

const RIVER40 =
  '3:fold 4:fold 5:raise 6:fold 1:call 2:call 1:check 2:check 5:check 1:check 2:bet 5:call 1:fold';

const AC1_TIP =
  "Bluff check: Ben's $8 bet into $40 must make you fold 16.7% of the time (1 in 6). Calling $8 to win $48 pays " +
  'if Ben is bluffing at least 14.3% of the time (1 in 7).';
const AC4_TIP =
  "Bluff check: Ben's $16 raise into $48 must make you fold 25.0% of the time (1 in 4). Calling $8 to win $64 " +
  'pays if Ben is bluffing at least 11.1% of the time (1 in 9).';
const AC5_TIP =
  "Bluff check: Ben's $16 raise into $64 must make you fold 20.0% of the time (1 in 5). Calling $8 to win $80 " +
  'pays if Ben is bluffing at least 9.1% of the time (1 in 11).';

describe('review bluff check on every river decision', () => {
  it('each river decision shows its own tip after its explanation', () => {
    const ac5 = render(userTableAfter(REVIEW_DECK, `${RIVER40} 2:bet 5:raise 2:raise 5:call`));
    const ac4 = render(userTableAfter(REVIEW_DECK, `${RIVER40} 2:check 5:bet 2:raise 5:call`));

    expect(entriesOf(ac5, 'river').map(tipsOf)).toEqual([[AC1_TIP], [AC5_TIP]]);
    expect(entriesOf(ac4, 'river').map(tipsOf)).toEqual([[], [AC4_TIP]]);

    for (const html of [ac5, ac4]) {
      for (const street of ['flop', 'turn']) {
        const entries = entriesOf(html, street);
        expect(entries.length).toBeGreaterThan(0);
        for (const entry of entries) expect(entry).not.toContain('data-part="bluff-check"');
      }
    }
  });
});
