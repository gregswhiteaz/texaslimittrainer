import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { sentencesOf } from '../../src/advice/golden';
import { decisionRecord } from '../../src/table/hand-record';
import { storedReviewEntries } from '../../src/table/review';
import { completedHand, type CompletedHand, type TableState } from '../../src/table/session';
import { ReviewPanel } from '../../src/ui/table/ReviewPanel';
import { REVIEW_BLUFF_CHECK } from '../support/table-scenarios';

vi.setConfig({ testTimeout: 30_000 });

function done(table: TableState): CompletedHand {
  const hand = completedHand(table);
  if (hand === null) throw new Error('Hand not complete');
  return hand;
}

const text = (markup: string): string =>
  markup
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&#x27;/g, "'");

function entryOf(html: string, street: string): string {
  const entries = [...html.matchAll(/<li[^>]*data-street="([a-z]+)"[^>]*>(.*?)<\/li>/gs)].filter(
    (m) => m[1] === street,
  );
  expect(entries).toHaveLength(1);
  return entries[0]?.[2] ?? '';
}

const AC1_TIP =
  "Bluff check: Ben's $8 bet into $40 must make you fold 16.7% of the time (1 in 6). Calling $8 to win $48 pays " +
  'if Ben is bluffing at least 14.3% of the time (1 in 7).';

describe('review bluff check line', () => {
  it('the tip is a separate line right after the explanation', () => {
    const hand = done(REVIEW_BLUFF_CHECK);
    const entries = storedReviewEntries(hand, hand.userDecisions.map(decisionRecord));
    const html = renderToString(<ReviewPanel handNumber={1} entries={entries} />);

    const river = entryOf(html, 'river');
    const tips = [...river.matchAll(/<p data-part="bluff-check">(.*?)<\/p>/gs)];
    expect(tips).toHaveLength(1);
    expect(text(tips[0]?.[1] ?? '')).toBe(AC1_TIP);

    const pair = /<p data-part="explanation">(.*?)<\/p>(<[^>]*>)/s.exec(river);
    expect(pair?.[2]).toBe('<p data-part="bluff-check">');
    const explanation = text(pair?.[1] ?? '');
    expect(explanation).not.toContain('Bluff check');
    expect(sentencesOf(explanation).length).toBeGreaterThan(0);
    expect(sentencesOf(explanation).length).toBeLessThanOrEqual(3);

    expect(entryOf(html, 'flop')).not.toContain('data-part="bluff-check"');
    expect(entryOf(html, 'turn')).not.toContain('data-part="bluff-check"');
  });
});
