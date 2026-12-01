import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { HandState } from '../../src/engine/hand';
import { chipStack } from '../../src/table/chips';
import { amountText } from '../../src/table/money';
import { seatSession, type TableState } from '../../src/table/session';
import { TableView } from '../../src/ui/table/Table';
import {
  AVA_TURN_FOLD_OUT,
  AVA_TURN_FOLD_OUT_HISTORY,
  FLOP_BET,
  KINGS_SHOWDOWN,
  PREFLOP,
  SIDE_POT_SHOWDOWN,
  SIT_AND_GO_DEALT,
  SPLIT_SIDE_POT_SHOWDOWN,
  SPLIT_STRAIGHT,
  STORYBOARD_HISTORY,
} from '../support/table-scenarios';

const noop = (): void => undefined;

const render = (table: TableState): string =>
  renderToString(<TableView table={table} onAct={noop} onLeave={noop} />).replace(/<!-- -->/g, '');

/** Each seat's `<li>` body by seat number. */
function seatBodies(html: string): Map<number, string> {
  const list = /<ul aria-label="Seats"[^>]*>(.*?)<\/ul>/s.exec(html)?.[1] ?? '';
  return new Map(
    [...list.matchAll(/<li([^>]*)>(.*?)<\/li>/gs)].map(([, attrs = '', body = '']) => [
      Number(/data-seat="(\d+)"/.exec(attrs)?.[1]),
      body,
    ]),
  );
}

function seatBody(html: string, seat: number): string {
  const body = seatBodies(html).get(seat);
  if (body === undefined) throw new Error(`No seat ${seat} in ${html}`);
  return body;
}

interface Marker {
  readonly attrs: string;
  readonly text: string;
  readonly chips: string[];
}

/** The `data-part="bet"` or `"won"` markers in `body`. */
function markers(body: string, kind: 'bet' | 'won'): Marker[] {
  return [
    ...body.matchAll(
      new RegExp(`<div class="seat-chips" data-part="${kind}"([^>]*)>(.*?)</div>`, 'gs'),
    ),
  ].map(([, attrs = '', inner = '']) => ({
    attrs,
    text: /<span data-part="chip-amount" aria-hidden="true">([^<]*)<\/span>/.exec(inner)?.[1] ?? '',
    chips: [...inner.matchAll(/<span class="chip" data-chip="(\w+)"/g)].map((m) => m[1] ?? ''),
  }));
}

const contribution = (table: TableState, seat: number): number =>
  (table.hand as HandState).players.find((p) => p.seat === seat)?.streetContribution ?? 0;

/** Seat → won marker text, for every seat that has one. */
function wonTexts(html: string): Record<number, string> {
  const won: Record<number, string> = {};
  for (const [seat, body] of seatBodies(html)) {
    const found = markers(body, 'won');
    if (found.length > 0) {
      expect(found, `seat ${seat}`).toHaveLength(1);
      won[seat] = found[0]?.text ?? '';
    }
  }
  return won;
}

const potText = (html: string): string | undefined =>
  /<p class="table-pot">([^<]*)<\/p>/.exec(html)?.[1];

const felt = (html: string): string =>
  /<div class="table-felt">(.*?)<ul aria-label="Seats"/s.exec(html)?.[1] ?? '';

describe('seat chips acceptance', () => {
  it('the amount in front of every seat equals its street contribution after every action', () => {
    for (const [name, history] of [
      ['storyboard', STORYBOARD_HISTORY],
      ['Ava turn fold-out', AVA_TURN_FOLD_OUT_HISTORY],
    ] as const) {
      expect(history.length, name).toBeGreaterThan(10);
      history.forEach((table, i) => {
        const hand = table.hand as HandState;
        const html = render(table);
        for (const [seat, body] of seatBodies(html)) {
          const label = `${name} state ${i} seat ${seat}`;
          const c = contribution(table, seat);
          if (hand.result === null && c > 0) {
            const [bet, ...rest] = markers(body, 'bet');
            expect(rest, label).toEqual([]);
            expect(bet?.text, label).toBe(amountText(c, 'dollars'));
            expect(bet?.chips, label).toHaveLength(chipStack(c, 4, 8).length);
          } else {
            expect(body, label).not.toContain('data-part="bet"');
            if (markers(body, 'won').length === 0) {
              expect(body, label).not.toContain('class="chip"');
            }
          }
        }
      });
    }
    const seated = render(seatSession());
    expect(seated).not.toContain('seat-chips');
    expect(seated).not.toContain('class="chip"');
  });

  it('blinds show $2 and $4 chip stacks', () => {
    const blinds = STORYBOARD_HISTORY[0] as TableState;
    const html = render(blinds);
    expect(markers(seatBody(html, 1), 'bet')).toEqual([
      { attrs: ' data-side="right"', text: '$2', chips: ['silver'] },
    ]);
    expect(markers(seatBody(html, 2), 'bet')).toEqual([
      { attrs: ' data-side="below"', text: '$4', chips: ['red'] },
    ]);
    for (const seat of [3, 4, 5, 6]) {
      expect(seatBody(html, seat), `seat ${seat}`).not.toContain('seat-chips');
    }

    const sng = render(SIT_AND_GO_DEALT);
    const blindSeats = (SIT_AND_GO_DEALT.hand as HandState).players.filter(
      (p) => p.streetContribution > 0,
    );
    expect(blindSeats.map((p) => p.streetContribution)).toEqual([10, 20]);
    expect(blindSeats.map((p) => markers(seatBody(sng, p.seat), 'bet').map((m) => m.text))).toEqual(
      [['10'], ['20']],
    );
  });

  it('when the flop is dealt no stack remains and the pot shows $26', () => {
    const flop = STORYBOARD_HISTORY.find((t) => (t.hand as HandState).street === 'flop');
    expect(flop).toBeDefined();
    const html = render(flop as TableState);
    expect(html).not.toContain('data-part="bet"');
    expect(html).not.toContain('class="chip"');
    expect(potText(html)).toBe('Pot $26');
  });

  it('a turn fold-out moves the pot to Ava with the amount won', () => {
    expect(AVA_TURN_FOLD_OUT_HISTORY).toHaveLength(12);
    const afterBet = AVA_TURN_FOLD_OUT_HISTORY[9] as TableState;
    expect((afterBet.hand as HandState).street).toBe('turn');
    expect(markers(seatBody(render(afterBet), 1), 'bet').map((m) => m.text)).toEqual(['$8']);

    const turnStart = AVA_TURN_FOLD_OUT_HISTORY[8] as TableState;
    expect((turnStart.hand as HandState).street).toBe('turn');
    const stack = (html: string): string | undefined =>
      /<span data-part="stack">([^<]*)<\/span>/.exec(seatBody(html, 1))?.[1];
    expect(stack(render(turnStart))).toBe('$156');

    const html = render(AVA_TURN_FOLD_OUT);
    expect(html).not.toContain('data-part="bet"');
    expect(wonTexts(html)).toEqual({ 1: '$12' });
    expect(potText(html)).toBe('Pot $0');
    expect(stack(html)).toBe('$168');
    expect(html).toContain('<span data-part="winner">Ava wins $12</span>');
  });

  it("Ben's $122 pot moves to his seat and the pot area is empty", () => {
    const html = render(KINGS_SHOWDOWN);
    expect(wonTexts(html)).toEqual({ 2: '$122' });
    expect(html).not.toContain('data-part="bet"');
    expect(html.match(/class="seat-chips"/g)).toHaveLength(1);
    expect(felt(html)).not.toBe('');
    expect(felt(html)).not.toContain('class="chip"');
    expect(potText(html)).toBe('Pot $0');
  });

  it('a split $60 pot shows $30 at each winner', () => {
    expect(wonTexts(render(SPLIT_STRAIGHT))).toEqual({ 1: '$30', 2: '$30' });
  });

  it('main and side pots move to their own winners', () => {
    expect(wonTexts(render(SIDE_POT_SHOWDOWN))).toEqual({ 5: '$60', 2: '$80' });
    expect(wonTexts(render(SPLIT_SIDE_POT_SHOWDOWN))).toEqual({ 5: '$60', 2: '$41', 1: '$40' });
  });

  it('the This street text follows the recorded decision', () => {
    for (const [table, seats] of [
      [FLOP_BET, [2]],
      [PREFLOP, [1, 2, 5]],
    ] as const) {
      const html = render(table);
      for (const seat of seats) {
        const body = seatBody(html, seat);
        const amount = amountText(contribution(table, seat), 'dollars');
        expect(body).toContain(
          `<span class="visually-hidden"><span data-part="street">This street ${amount}</span></span>`,
        );
        expect(body.match(/This street/g), `seat ${seat}`).toHaveLength(1);
        expect(markers(body, 'bet').map((m) => m.text)).toEqual([amount]);
      }
    }
  });
});
