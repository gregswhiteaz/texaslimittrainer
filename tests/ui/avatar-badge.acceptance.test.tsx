import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BOT_NAMES, REPLACEMENT_NAMES, replacementName } from '../../src/bots/lineup';
import { dealHand, nextHand, type TableState } from '../../src/table/session';
import { AvatarBadge } from '../../src/ui/table/AvatarBadge';
import { TableView } from '../../src/ui/table/Table';
import { SEAT_BADGE_FILLS, SEAT_BADGE_TEXT, seatBadgeFill } from '../../src/ui/theme';
import { contrastRatio } from '../support/contrast';
import {
  FLOP_BET,
  KINGS_SHOWDOWN,
  SCENARIO_CODE,
  SEAT_1_DEALT,
  userTurnAt,
  withFinalStacks,
} from '../support/table-scenarios';

const noop = (): void => undefined;

function render(table: TableState): string {
  return renderToString(<TableView table={table} onAct={noop} onLeave={noop} />);
}

interface SeatMarkup {
  seat: number;
  body: string;
}

function seatItems(html: string): SeatMarkup[] {
  const list = /<ul aria-label="Seats"[^>]*>(.*?)<\/ul>/s.exec(html)?.[1] ?? '';
  return [...list.matchAll(/<li([^>]*)>(.*?)<\/li>/gs)].map(([, attrs = '', body = '']) => ({
    seat: Number(/data-seat="(\d+)"/.exec(attrs)?.[1]),
    body,
  }));
}

function seatBody(html: string, seat: number): string {
  const item = seatItems(html).find((s) => s.seat === seat);
  if (item === undefined) throw new Error(`No seat ${seat} in ${html}`);
  return item.body;
}

interface Badge {
  attrs: string;
  text: string;
  background: string;
  colour: string;
}

/** Every avatar span in a seat body. */
function badges(body: string): Badge[] {
  return [...body.matchAll(/<span([^>]*data-part="avatar"[^>]*)>(.*?)<\/span>/gs)].map(
    ([, attrs = '', text = '']) => ({
      attrs,
      text,
      background: /background-color:\s*([^;"]+)/.exec(attrs)?.[1] ?? '',
      colour: /[^-]color:\s*([^;"]+)/.exec(attrs)?.[1] ?? '',
    }),
  );
}

function badgeAt(html: string, seat: number): Badge {
  const found = badges(seatBody(html, seat));
  expect(found, `seat ${seat}`).toHaveLength(1);
  return found[0] as Badge;
}

const nameOf = (body: string): string | null =>
  /<span data-part="name"[^>]*>(.*?)<\/span>/s.exec(body)?.[1] ?? null;

describe('TASK-4.7 avatar badges', () => {
  it('a 6-max table shows Av, Be, Ca, De and El badges on the bot seats and none on yours', () => {
    const html = render(FLOP_BET);
    const expected: [number, string, string][] = [
      [1, 'Ava', 'Av'],
      [2, 'Ben', 'Be'],
      [3, 'Cal', 'Ca'],
      [4, 'Dee', 'De'],
      [6, 'Eli', 'El'],
    ];
    for (const [seat, name, initials] of expected) {
      const body = seatBody(html, seat);
      const badge = badgeAt(html, seat);
      expect(badge.text).toBe(initials);
      expect(badge.attrs).toContain('aria-hidden="true"');
      expect(body).toMatch(
        new RegExp(
          `<span class="seat-name-row"><span[^>]*data-part="avatar"[^>]*>${initials}</span><span data-part="name">${name}</span></span>`,
        ),
      );
      expect(nameOf(body)).toBe(name);
    }
    expect(seatBody(html, 5)).not.toContain('data-part="avatar"');
  });

  it('every bot and replacement name renders its first two letters', () => {
    // Positions 17-34: "Jay 2" ... "Zed 2", then "Jay 3".
    const numbered = Array.from({ length: 18 }, (_, i) => replacementName(17 + i));
    expect(numbered[0]).toBe('Jay 2');
    expect(numbered.slice(-2)).toEqual(['Zed 2', 'Jay 3']);
    const names = [...BOT_NAMES, ...REPLACEMENT_NAMES, ...numbered];
    expect(names).toHaveLength(9 + 17 + 18);
    for (const name of names) {
      const markup = renderToStaticMarkup(<AvatarBadge seat={1} name={name} />);
      const text = />([^<]*)<\/span>$/.exec(markup)?.[1];
      expect(text, name).toBe(name.slice(0, 2));
      expect(text).toHaveLength(2);
    }
  });

  it('badge text has at least 4.5 to 1 contrast on its seat colour at every seat from 2 to 10 players', () => {
    expect(new Set(SEAT_BADGE_FILLS).size).toBe(10);
    for (const fill of SEAT_BADGE_FILLS) expect(fill).toMatch(/^#[0-9A-F]{6}$/);
    for (let seat = 1; seat <= 10; seat += 1) {
      expect(
        contrastRatio(seatBadgeFill(seat), SEAT_BADGE_TEXT),
        `seat ${seat}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
    const tables = [2, 3, 4, 5, 6, 7, 8, 9, 10].map(userTurnAt).concat(SEAT_1_DEALT);
    const seen = new Set<number>();
    for (const table of tables) {
      const html = render(table);
      for (const seat of table.seats.filter((s) => s.kind === 'bot')) {
        const badge = badgeAt(html, seat.seat);
        expect(badge.background.toUpperCase()).toBe(seatBadgeFill(seat.seat));
        expect(badge.colour.toUpperCase()).toBe(SEAT_BADGE_TEXT);
        seen.add(seat.seat);
      }
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("a busted bot's replacement shows its own initials in the same seat colour at the next hand", () => {
    const before = render(KINGS_SHOWDOWN);
    expect(badgeAt(before, 3).text).toBe('Ca');
    const next = dealHand(nextHand(withFinalStacks([160, 222, 0, 160, 96, 165])), SCENARIO_CODE);
    const after = render(next);
    expect(nameOf(seatBody(after, 3))).toBe('Jay');
    expect(badgeAt(after, 3).text).toBe('Ja');
    expect(badgeAt(after, 3).background).toBe(badgeAt(before, 3).background);
    expect([1, 2, 4, 6].map((seat) => badgeAt(after, seat).text)).toEqual(['Av', 'Be', 'De', 'El']);
  });
});
