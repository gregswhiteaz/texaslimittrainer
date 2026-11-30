import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { playerView } from '../../src/engine/player-view';
import type { HandState } from '../../src/engine/hand';
import { recommend, userAdviceOptions } from '../../src/advice/recommend';
import { actionLog } from '../../src/table/action-log';
import { decisionRecord } from '../../src/table/hand-record';
import { hintCard, type HintCardView } from '../../src/table/hint';
import { amountUnit, type AmountUnit } from '../../src/table/money';
import { storedReviewEntries } from '../../src/table/review';
import { completedHand, type CompletedHand, type TableState } from '../../src/table/session';
import { TableView, type ReviewState } from '../../src/ui/table/Table';
import { flopBetFinished, flopBetTable, SIT_AND_GO_DEALT } from '../support/table-scenarios';

const noop = (): void => undefined;

function render(
  table: TableState,
  extra: { hint?: HintCardView; review?: ReviewState } = {},
): string {
  return renderToString(
    <TableView
      table={table}
      onAct={noop}
      onLeave={noop}
      hint={extra.hint === undefined ? null : { status: 'ready', card: extra.hint }}
      review={extra.review ?? null}
    />,
  ).replace(/<!-- -->/g, '');
}

/** The markup of the seat at `seat` in the Seats list. */
function seatHtml(html: string, seat: number): string {
  const list = /<ul aria-label="Seats"[^>]*>(.*?)<\/ul>/s.exec(html)?.[1] ?? '';
  return new RegExp(`<li data-seat="${seat}"[^>]*>(.*?)</li>`, 's').exec(list)?.[1] ?? '';
}

const part = (html: string, name: string): string =>
  new RegExp(`<span data-part="${name}">([^<]*)</span>`).exec(html)?.[1] ?? '';

const parts = (html: string, name: string): string[] =>
  [...html.matchAll(new RegExp(`<span data-part="${name}">([^<]*)</span>`, 'g'))].map(
    (m) => m[1] ?? '',
  );

const potOf = (html: string): string => /<p class="table-pot">([^<]*)<\/p>/.exec(html)?.[1] ?? '';

const chipAmount = (seat: string): string =>
  /<span data-part="chip-amount"[^>]*>([^<]*)</.exec(seat)?.[1] ?? '';

function actionButtons(html: string): string[] {
  const bar =
    /<div role="group" aria-label="Your actions"[^>]*>(.*?)<\/div>/s.exec(html)?.[1] ?? '';
  return [...bar.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1] ?? '');
}

const logTexts = (html: string): string[] =>
  [...html.matchAll(/<li data-log-entry="[^"]*">([^<]*)<\/li>/g)].map((m) => m[1] ?? '');

const hintSection = (html: string): string =>
  /<section id="hint-card"[^>]*>(.*?)<\/section>/s.exec(html)?.[0] ?? '';

const panelOf = (html: string): string =>
  /<aside class="review-panel"[^>]*>(.*?)<\/aside>/s.exec(html)?.[0] ?? '';

function userHint(table: TableState): HintCardView {
  const view = playerView(table.hand as HandState, table.config.userSeat);
  return hintCard(recommend(view, userAdviceOptions()), view, table);
}

function reviewOf(table: TableState, unit?: AmountUnit): ReviewState {
  const hand = completedHand(table) as CompletedHand;
  const decisions = hand.userDecisions.map(decisionRecord);
  return { entries: storedReviewEntries(hand, decisions, unit), open: true };
}

describe('TASK-5.3 sit-and-go chips', () => {
  it('AC#1 AC#3 a sit-and-go flop shows Ben 1,460, bet 40, Bet 40 and a plain pot', () => {
    const html = render(flopBetTable('sit-and-go'));
    const ben = seatHtml(html, 2);
    expect(part(ben, 'stack')).toBe('1,460');
    expect(part(ben, 'street')).toBe('This street 40');
    expect(chipAmount(ben)).toBe('40');
    expect(part(ben, 'action')).toBe('Bet 40');
    expect(potOf(html)).toBe('Pot 160');
    expect(actionButtons(html)).toEqual(['Fold', 'Call 40', 'Raise to 80']);
    expect(html).not.toContain('$');
  });

  it('AC#2 the sit-and-go action log reads posts small blind 10 and bets 40 with no $', () => {
    const table = flopBetTable('sit-and-go');
    const texts = actionLog(table).map((e) => e.text);
    expect(texts).toEqual(
      expect.arrayContaining([
        'Ava posts small blind 20',
        'Ben posts big blind 40',
        'You call 40',
        'Ben bets 40',
      ]),
    );
    expect(texts.filter((t) => t.includes('$'))).toEqual([]);
    const rendered = logTexts(render(table));
    expect(rendered).toEqual(texts);

    const level1 = actionLog(SIT_AND_GO_DEALT).map((e) => e.text);
    expect(level1).toEqual(
      expect.arrayContaining(['Ava posts small blind 10', 'Ben posts big blind 20']),
    );
  });

  it('AC#4 the sit-and-go hint card, pot-odds wording included, has no $', () => {
    const table = flopBetTable('sit-and-go');
    const card = userHint(table);
    expect(['Fold', 'Call 40', 'Raise to 80']).toContain(card.action);
    expect(card.explanation).toContain('Pot odds');
    const section = hintSection(render(table, { hint: card }));
    expect(section).toContain(`Recommended: ${card.action}`);
    expect(section).not.toContain('$');
  });

  it('AC#4 the sit-and-go Hand Review shows Call 40 and You lost 80 with no $', () => {
    const table = flopBetFinished('sit-and-go');
    const panel = panelOf(render(table, { review: reviewOf(table, 'chips') }));
    expect(parts(panel, 'you')).toEqual(['Call 40', 'Call 40', 'Check', 'Check']);
    const advice = parts(panel, 'advice');
    expect(advice).toHaveLength(4);
    for (const a of advice) {
      expect(a).toMatch(/^(Fold|Check|Call 40|Bet 40|Raise to 80|Call 80|Bet 80|Raise to 160)$/);
    }
    expect(part(panel, 'result')).toBe('You lost 80');
    expect(parts(panel, 'equity')[0]).toMatch(/^Equity \d+(\.\d)?%$/);
    expect(parts(panel, 'required')[0]).toMatch(/^Required equity \d+(\.\d)?%$/);
    const explanations = [...panel.matchAll(/<p data-part="explanation">([^<]*)<\/p>/g)];
    expect(explanations[1]?.[1]).toContain('Pot odds');
    expect(panel).not.toContain('$');
  });

  it('AC#6 a $4/$8 cash game keeps $146, Bet $4 and You lost $8', () => {
    const flop = flopBetTable('cash');
    const html = render(flop);
    const ben = seatHtml(html, 2);
    expect(part(ben, 'stack')).toBe('$146');
    expect(chipAmount(ben)).toBe('$4');
    expect(part(ben, 'action')).toBe('Bet $4');
    expect(potOf(html)).toBe('Pot $16');
    expect(actionButtons(html)).toEqual(['Fold', 'Call $4', 'Raise to $8']);
    expect(actionLog(flop).map((e) => e.text)).toEqual(
      expect.arrayContaining(['Ava posts small blind $2', 'Ben bets $4']),
    );
    expect(['Fold', 'Call $4', 'Raise to $8']).toContain(userHint(flop).action);

    const finished = flopBetFinished('cash');
    for (const unit of [undefined, amountUnit(finished.config)]) {
      const panel = panelOf(render(finished, { review: reviewOf(finished, unit) }));
      expect(parts(panel, 'you')).toEqual(['Call $4', 'Call $4', 'Check', 'Check']);
      expect(part(panel, 'result')).toBe('You lost $8');
    }
  });
});
