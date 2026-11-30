import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SHORT_STACK_NOTE } from '../../src/advice/explanations';
import { recommend, userAdviceOptions } from '../../src/advice/recommend';
import { decisionRecord } from '../../src/table/hand-record';
import { storedReviewEntries } from '../../src/table/review';
import { completedHand, type CompletedHand, type TableState } from '../../src/table/session';
import { TableView } from '../../src/ui/table/Table';
import { raiseThenFold, sitAndGoUserAt, userTurnAt } from '../support/table-scenarios';

// TASK-9.9: each review entry shows the advice's approximate label and short-stack note, each on its own line.

const noop = (): void => undefined;

/** Text content: tags and React's text separators removed, entities decoded. */
function text(html: string): string {
  return html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The text of every `<p>` with `data-part="name"`. */
function parts(html: string, name: string): string[] {
  return [...html.matchAll(new RegExp(`<p data-part="${name}"[^>]*>(.*?)</p>`, 'gs'))].map(
    ([, body]) => text(body as string),
  );
}

function done(table: TableState): CompletedHand {
  const hand = completedHand(table);
  if (hand === null) throw new Error('Hand not complete');
  return hand;
}

/** The review panel of `table`'s finished hand, as the app builds it from the stored decisions. */
function panel(table: TableState): string {
  const hand = done(table);
  const entries = storedReviewEntries(hand, hand.userDecisions.map(decisionRecord));
  const html = renderToString(
    <TableView table={table} onAct={noop} onLeave={noop} review={{ entries, open: true }} />,
  );
  const aside = /<aside class="review-panel"[^>]*>(.*?)<\/aside>/s.exec(html)?.[1];
  if (aside === undefined) throw new Error('No review panel');
  return aside;
}

/** Each entry's markup; an entry runs to the next entry or the list's end (opponent items nest inside). */
function entries(aside: string): string[] {
  const list = /<ol aria-label="Decisions"[^>]*>(.*)<\/ol>/s.exec(aside)?.[1] ?? '';
  return [...list.matchAll(/<li data-entry="\d+"[^>]*>(.*?)(?=<li data-entry|$)/gs)].map(
    ([, body = '']) => body,
  );
}

const MOVES_THEN_APPROXIMATE =
  /<p data-part="moves">(?:(?!<\/p>).)*<\/p><p data-part="approximate">/s;
const EXPLANATION_THEN_NOTE = /<p data-part="explanation">[^<]*<\/p><p data-part="short-stack">/;

describe('TASK-9.9 review entry labels', () => {
  it('every entry at 5 players shows approximate (based on 6-max) and at 8 approximate (based on full ring)', () => {
    const cases: [number, string][] = [
      [5, 'approximate (based on 6-max)'],
      [8, 'approximate (based on full ring)'],
      [3, 'approximate (based on 6-max)'],
      [4, 'approximate (based on 6-max)'],
      [7, 'approximate (based on 6-max)'],
    ];
    for (const [n, label] of cases) {
      const items = entries(panel(raiseThenFold(userTurnAt(n))));
      expect(items, `${n} players`).toHaveLength(2);
      for (const item of items) {
        expect(parts(item, 'approximate'), `${n} players`).toEqual([label]);
        expect(item).toMatch(MOVES_THEN_APPROXIMATE);
        const [explanation = ''] = parts(item, 'explanation');
        expect(explanation).not.toContain('approximate');
      }
    }
  });

  it('no entry at 2, 6, 9 or 10 players shows an approximate label', () => {
    for (const n of [2, 6, 9, 10]) {
      const aside = panel(raiseThenFold(userTurnAt(n)));
      const items = entries(aside);
      expect(items, `${n} players`).toHaveLength(2);
      expect(aside).not.toContain('data-part="approximate"');
      expect(text(aside)).not.toContain('approximate');
      for (const item of items) {
        expect(item).toMatch(
          /<span data-part="grade"[^>]*>(Correct|Minor error|Major error)<\/span>/,
        );
        const [explanation = ''] = parts(item, 'explanation');
        expect(explanation.length).toBeGreaterThan(0);
      }
    }
  });

  it('a sit-and-go entry at 9 big bets shows one short-stack sentence and an entry at 10 shows none', () => {
    const nine = panel(raiseThenFold(sitAndGoUserAt(9)));
    const nineItems = entries(nine);
    expect(nineItems).toHaveLength(2);
    for (const item of nineItems) {
      expect(parts(item, 'short-stack')).toEqual([SHORT_STACK_NOTE]);
      expect(text(item).split('Short stack:')).toHaveLength(2);
      const [explanation = ''] = parts(item, 'explanation');
      expect(explanation).not.toContain('Short stack');
      expect(item).toMatch(EXPLANATION_THEN_NOTE);
    }

    const ten = panel(raiseThenFold(sitAndGoUserAt(10)));
    const [first = '', second = ''] = entries(ten);
    expect(entries(ten)).toHaveLength(2);
    expect(first).not.toContain('data-part="short-stack"');
    expect(text(first)).not.toContain('Short stack');
    expect(parts(second, 'short-stack')).toEqual([SHORT_STACK_NOTE]);
    expect(second).toMatch(EXPLANATION_THEN_NOTE);

    const cash = panel(raiseThenFold(userTurnAt(6)));
    expect(cash).not.toContain('data-part="short-stack"');

    for (const aside of [nine, ten]) expect(aside).not.toContain('data-part="approximate"');
  });

  it('each entry shows the same label and note as the hint at that decision', () => {
    for (const table of [raiseThenFold(userTurnAt(7)), raiseThenFold(sitAndGoUserAt(9))]) {
      const hand = done(table);
      const items = entries(panel(table));
      expect(items).toHaveLength(hand.userDecisions.length);
      hand.userDecisions.forEach(({ view }, i) => {
        const recommendation = recommend(view, userAdviceOptions());
        const item = items[i] ?? '';
        expect(parts(item, 'approximate')).toEqual(
          recommendation.approximateLabel === null ? [] : [recommendation.approximateLabel],
        );
        expect(parts(item, 'short-stack')).toEqual(
          recommendation.shortStackNote === undefined ? [] : [recommendation.shortStackNote],
        );
      });
    }
  });
});
