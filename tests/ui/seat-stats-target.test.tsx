import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { TableState } from '../../src/table/session';
import { TableView } from '../../src/ui/table/Table';
import { FLOP_BET, TEN_SEAT_FLOP } from '../support/table-scenarios';

const noop = (): void => undefined;
const STATS_BUTTON =
  /^<button type="button" class="seat-stats-target" aria-expanded="false"><span class="visually-hidden">([^<]*)<\/span><\/button>/;

const seatItems = (table: TableState): { attrs: string; body: string }[] => {
  const html = renderToString(<TableView table={table} onAct={noop} onLeave={noop} />);
  const list = /<ul aria-label="Seats"[^>]*>(.*?)<\/ul>/s.exec(html)?.[1] ?? '';
  return [...list.matchAll(/<li([^>]*)>(.*?)<\/li>/gs)].map(([, attrs = '', body = '']) => ({
    attrs,
    body,
  }));
};

const dataParts = (body: string): string[] =>
  [...body.matchAll(/<span data-part="[^"]*">.*?<\/span>/gs)].map(([span]) => span);

describe('seat stats target (TASK-3.17 SPEC-07)', () => {
  it("every bot seat starts with its named stats button and the user's seat has none", () => {
    for (const [table, seatCount] of [
      [FLOP_BET, 6],
      [TEN_SEAT_FLOP, 10],
    ] as const) {
      const items = seatItems(table);
      expect(items).toHaveLength(seatCount);
      const user = items.filter((item) => /\sdata-user(=|\s|$)/.test(item.attrs));
      expect(user).toHaveLength(1);
      expect(user[0]?.body).not.toContain('<button');
      for (const { attrs, body } of items) {
        expect(attrs).not.toContain('tabindex');
        expect(body).not.toContain('tabindex');
        if (user[0]?.attrs === attrs) continue;
        const name = /<span data-part="name">([^<]*)<\/span>/.exec(body)?.[1];
        expect(name).toMatch(/^[A-Z][a-z]+$/);
        expect(STATS_BUTTON.exec(body)?.[1]).toBe(`${name}&#x27;s stats`);
        expect(body.match(/<button[\s>]/g)).toHaveLength(1);
        const without = body.replace(STATS_BUTTON, '');
        expect(dataParts(body)).toEqual(dataParts(without));
        expect(dataParts(without).length).toBeGreaterThan(0);
      }
    }
  });
});
