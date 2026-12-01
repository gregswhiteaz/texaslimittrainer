import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { avatarInitials } from '../../src/ui/table/AvatarBadge';
import { TableView } from '../../src/ui/table/Table';
import { SEAT_BADGE_FILLS, seatBadgeFill } from '../../src/ui/theme';
import { contrastRatio } from '../support/contrast';
import { SIT_AND_GO_EMPTY_SEAT } from '../support/table-scenarios';

const noop = (): void => undefined;

function seatBody(html: string, seat: number): string {
  const match = new RegExp(`<li[^>]*data-seat="${seat}"[^>]*>(.*?)</li>`, 's').exec(html);
  if (match === null) throw new Error(`No seat ${seat}`);
  return match[1] ?? '';
}

const initialsAt = (html: string, seat: number): string[] =>
  [...seatBody(html, seat).matchAll(/data-part="avatar"[^>]*>([^<]*)</g)].map((m) => m[1] ?? '');

describe('avatar badge units', () => {
  it('initials take the first two characters and seat colours cover seats 1 to 10 only', () => {
    expect(avatarInitials('Ava')).toBe('Av');
    expect(avatarInitials('Jay 2')).toBe('Ja');
    expect(avatarInitials('X')).toBe('X');
    expect(seatBadgeFill(1)).toBe(SEAT_BADGE_FILLS[0]);
    expect(seatBadgeFill(10)).toBe(SEAT_BADGE_FILLS[9]);
    for (const seat of [0, 11, 2.5]) expect(() => seatBadgeFill(seat)).toThrow(RangeError);
    expect(contrastRatio('#FFFFFF', '#000000')).toBe(21);
    expect(contrastRatio('#F28B82', '#14171C')).toBeCloseTo(7.52, 2);
    expect(contrastRatio('rgb(20, 23, 28)', 'rgb(242, 139, 130)')).toBeCloseTo(7.52, 2);
  });

  it('no badge on the user seat or an empty seat', () => {
    const html = renderToString(
      <TableView table={SIT_AND_GO_EMPTY_SEAT} onAct={noop} onLeave={noop} />,
    );
    expect(seatBody(html, 1)).toBe('<span class="visually-hidden">Empty seat</span>');
    expect(initialsAt(html, 1)).toEqual([]);
    expect(initialsAt(html, 5)).toEqual([]);
    expect([2, 3, 4, 6].map((seat) => initialsAt(html, seat))).toEqual([
      ['Be'],
      ['Ca'],
      ['De'],
      ['El'],
    ]);
  });
});
