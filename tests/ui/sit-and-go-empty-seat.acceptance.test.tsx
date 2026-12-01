import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { nextHand, seatSession, type TableState } from '../../src/table/session';
import { tableView } from '../../src/table/table-view';
import { TableView, type ReviewState } from '../../src/ui/table/Table';
import { SIT_AND_GO_EMPTY_SEAT, sitAndGoFinished } from '../support/table-scenarios';

const noop = (): void => undefined;
const HELD: ReviewState = { entries: [], open: true };
const DEAL_NEXT = '<button type="button" class="deal-next">Deal next hand</button>';

const render = (table: TableState, review: ReviewState | null = null): string =>
  renderToString(
    <TableView
      table={table}
      onAct={noop}
      onLeave={noop}
      onHome={noop}
      review={review}
      onDealNext={noop}
      onRebuy={noop}
    />,
  ).replace(/<!-- -->/g, '');

/** Each seat's `<li>` attributes and body by seat number. */
function seatItems(html: string): Map<number, { attrs: string; body: string }> {
  const list = /<ul aria-label="Seats"[^>]*>(.*?)<\/ul>/s.exec(html)?.[1] ?? '';
  return new Map(
    [...list.matchAll(/<li([^>]*)>(.*?)<\/li>/gs)].map(([, attrs = '', body = '']) => [
      Number(/data-seat="(\d+)"/.exec(attrs)?.[1]),
      { attrs, body },
    ]),
  );
}

const textOf = (html: string): string => html.replace(/<[^>]*>/g, '');

describe('sit-and-go empty seat acceptance', () => {
  it('an empty sit-and-go seat shows no name, style, stack or card back', () => {
    const view = tableView(SIT_AND_GO_EMPTY_SEAT);
    const empty = view.seats.find((s) => s.seat === 1);
    expect(empty).toMatchObject({
      empty: true,
      name: '',
      style: null,
      stack: 0,
      holdsCards: false,
      isButton: false,
    });
    const before = tableView(seatSession({ gameType: 'sit-and-go' })).seats;
    for (const seat of view.seats) {
      expect(seat.slot, `seat ${seat.seat}`).toEqual(
        before.find((s) => s.seat === seat.seat)?.slot,
      );
    }

    const items = seatItems(render(SIT_AND_GO_EMPTY_SEAT));
    expect([...items.keys()].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    const seat1 = items.get(1) as { attrs: string; body: string };
    expect(seat1.attrs).toContain('data-empty=""');
    expect(seat1.attrs).toContain('class="seat seat-empty"');
    expect(seat1.body).not.toContain('data-part');
    expect(seat1.body).not.toContain('data-card');
    expect(seat1.body).not.toContain('<button');
    expect(textOf(seat1.body)).toBe('Empty seat');
    expect(seat1.body).toBe('<span class="visually-hidden">Empty seat</span>');

    for (const [seat, name] of [
      [2, 'Ben'],
      [3, 'Cal'],
      [4, 'Dee'],
      [5, 'You'],
      [6, 'Eli'],
    ] as const) {
      const { attrs, body } = items.get(seat) as { attrs: string; body: string };
      expect(attrs, `seat ${seat}`).not.toContain('data-empty');
      expect(body, `seat ${seat}`).toContain(`<span data-part="name">${name}</span>`);
      expect(body, `seat ${seat}`).toContain('data-part="stack"');
      if (seat !== 5) expect(body, `seat ${seat}`).toContain('data-card="back"');
    }
  });

  it('no Deal next hand button is shown once the sit-and-go is over', () => {
    for (const final of [
      [1500, 1500, 1500, 1500, 0, 3000],
      [0, 0, 0, 0, 9000, 0],
    ]) {
      const html = render(sitAndGoFinished(final), HELD);
      expect(html).not.toContain(DEAL_NEXT);
      expect(html).not.toContain('Deal next hand');
      expect(() => render(nextHand(sitAndGoFinished(final)))).not.toThrow();
    }
    // A bot on 0 is not the end: Deal next hand still shows.
    expect(render(sitAndGoFinished([0, 1979, 1500, 1500, 1500, 2521]), HELD)).toContain(DEAL_NEXT);
  });
});
