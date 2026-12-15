import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { decisionRecord } from '../../src/table/hand-record';
import { storedReviewEntries } from '../../src/table/review';
import { completedHand, type TableState } from '../../src/table/session';
import { TableView, type ReviewState } from '../../src/ui/table/Table';
import { REVIEW_BEN_AIR_FLOP, SHOWDOWN } from '../support/table-scenarios';

vi.setConfig({ testTimeout: 30_000 });

const noop = (): void => undefined;

function openReview(table: TableState): ReviewState {
  const hand = completedHand(table);
  if (hand === null) throw new Error('Hand not complete');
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

const render = (table: TableState): string =>
  panelOf(
    renderToString(
      <TableView table={table} onAct={noop} onLeave={noop} review={openReview(table)} />,
    ),
  );

describe('review air bluff label', () => {
  it('the table review shows a flop air bluff label', () => {
    const line = 'Ben bluffed the flop with queen high.';
    const markup = render(REVIEW_BEN_AIR_FLOP);
    const panel = text(markup);
    expect(panel.split(line)).toHaveLength(2);
    expect(panel.indexOf('Ben showed')).toBeGreaterThanOrEqual(0);
    expect(panel.indexOf(line)).toBeGreaterThan(panel.indexOf('Ben showed'));
    const paragraphs = [...markup.matchAll(/<p((?: [^>]*)?)>(.*?)<\/p>/gs)].filter(
      (m) => text(m[2] ?? '') === line,
    );
    expect(paragraphs).toHaveLength(1);
    expect(paragraphs[0]?.[1]).toContain('class="review-bluff"');
    expect(paragraphs[0]?.[1]).toContain('data-review-bluff="2"');

    const storyboard = text(render(SHOWDOWN));
    expect(storyboard.split('Ben bluffed the flop with three high.')).toHaveLength(2);
  });
});
