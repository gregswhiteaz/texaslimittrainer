import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { resolveSessionConfig, type TableState } from '../../src/table/session';
import { TableView } from '../../src/ui/table/Table';
import {
  BIG_BLIND_999,
  BIG_POT,
  KINGS_SHOWDOWN,
  SIT_AND_GO_DEALT,
} from '../support/table-scenarios';

const noop = (): void => undefined;

const render = (table: TableState): string =>
  renderToString(<TableView table={table} onAct={noop} onLeave={noop} />).replace(/<!-- -->/g, '');

/** The markup of the seat at `seat` in the Seats list. */
function seatHtml(html: string, seat: number): string {
  const list = /<ul aria-label="Seats"[^>]*>(.*?)<\/ul>/s.exec(html)?.[1] ?? '';
  return new RegExp(`<li data-seat="${seat}"[^>]*>(.*?)</li>`, 's').exec(list)?.[1] ?? '';
}

const part = (html: string, name: string): string =>
  new RegExp(`<span data-part="${name}">([^<]*)</span>`).exec(html)?.[1] ?? '';

const stackOf = (html: string, seat: number): string => part(seatHtml(html, seat), 'stack');

const potOf = (html: string): string => /<p class="table-pot">([^<]*)<\/p>/.exec(html)?.[1] ?? '';

function actionButtons(html: string): string[] {
  const bar =
    /<div role="group" aria-label="Your actions"[^>]*>(.*?)<\/div>/s.exec(html)?.[1] ?? '';
  return [...bar.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1] ?? '');
}

describe('money format acceptance', () => {
  it('a $1,240 stack and a $12,500 pot read with thousands separators', () => {
    const html = render(BIG_POT);
    expect(stackOf(html, 4)).toBe('$1,240');
    expect(potOf(html)).toBe('Pot $12,500');
  });

  it('a $999 bet and a $1,000 stack read as $999 and $1,000', () => {
    const html = render(BIG_BLIND_999);
    const ben = seatHtml(html, 2);
    expect(part(ben, 'stack')).toBe('$1,000');
    expect(part(ben, 'street')).toBe('This street $999');
    expect(part(ben, 'action')).toBe('Big blind $999');
    expect(stackOf(html, 5)).toBe('$1,000');
    expect(actionButtons(html)).toEqual(['Fold', 'Call $999', 'Raise all-in to $1,000']);
  });

  it('sit-and-go amounts are chips with no dollar sign', () => {
    const html = render(SIT_AND_GO_DEALT);
    expect([1, 2, 3, 4, 6, 5].map((seat) => stackOf(html, seat))).toEqual([
      '1,490',
      '1,480',
      '1,500',
      '1,500',
      '1,500',
      '1,500',
    ]);
    const seat2 = seatHtml(html, 2);
    expect(part(seat2, 'action')).toBe('Big blind 20');
    expect(part(seat2, 'street')).toBe('This street 20');
    expect(potOf(html)).toBe('Pot 30');
    expect(html).not.toContain('$');

    const won = render({
      ...KINGS_SHOWDOWN,
      config: resolveSessionConfig({ gameType: 'sit-and-go' }),
    });
    expect(won).toContain('<span data-part="winner">Ben wins 122</span>');
    expect(won).not.toContain('$');
  });
});
