import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CHIP_COLOURS } from '../../src/table/chips';
import { BRAND } from '../../src/ui/theme';
import { Chip } from '../../src/ui/table/TableArt';
import { TableView } from '../../src/ui/table/Table';
import { REPO_ROOT } from '../support/sandbox';
import { FLOP_BET } from '../support/table-scenarios';

const LOGO_COLOURS = ['#D7262E', '#1F3A6E', '#C9CED6'];
const noop = (): void => undefined;

function seatBodies(html: string): Map<string, string> {
  const list = /<ul aria-label="Seats"[^>]*>(.*?)<\/ul>/s.exec(html)?.[1] ?? '';
  return new Map(
    [...list.matchAll(/<li([^>]*)>(.*?)<\/li>/gs)].map(([, attrs = '', body = '']) => [
      /data-seat="(\d+)"/.exec(attrs)?.[1] ?? '',
      body,
    ]),
  );
}

describe('table art', () => {
  it('every chip denomination is drawn in red, navy and silver', () => {
    const seen = new Set<string>();
    for (const colour of CHIP_COLOURS) {
      const html = renderToString(<Chip colour={colour} />);
      const fill = /background-color:\s*([^;"]+)/.exec(html)?.[1]?.trim().toUpperCase();
      const edge = /border-color:\s*([^;"]+)/.exec(html)?.[1]?.trim().toUpperCase();
      expect(LOGO_COLOURS, `${colour} fill in ${html}`).toContain(fill);
      expect(LOGO_COLOURS, `${colour} edge in ${html}`).toContain(edge);
      expect(fill, `${colour} fill differs from its edge`).not.toBe(edge);
      seen.add(fill ?? '').add(edge ?? '');
    }
    expect([...seen].sort()).toEqual([...LOGO_COLOURS].sort());
  });

  it('the drawn dealer button keeps data-part dealer and its accessible text', () => {
    const html = renderToString(<TableView table={FLOP_BET} onAct={noop} onLeave={noop} />);
    const seats = seatBodies(html);
    const button = seats.get('6') ?? '';
    expect(button.match(/data-part="dealer"/g)).toHaveLength(1);
    const dealer = /<span data-part="dealer"[^>]*>(.*?<\/svg>.*?<\/span>)<\/span>/s.exec(
      button,
    )?.[1];
    expect(dealer, button).toBeDefined();
    expect(dealer).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(dealer).toContain('<span class="visually-hidden">Dealer button</span>');
    expect(button).not.toContain('<span aria-hidden="true">D</span>');
    for (const [seat, body] of seats) {
      if (seat !== '6') expect(body, `seat ${seat}`).not.toContain('data-part="dealer"');
    }
  });

  it('brand tokens match REQ-067.4 and the felt CSS', () => {
    expect(BRAND).toEqual({
      felt: '#2F6B4F',
      rail: '#24543E',
      chipRed: '#D7262E',
      chipNavy: '#1F3A6E',
      chipSilver: '#C9CED6',
    });
    const css = readFileSync(join(REPO_ROOT, 'src/ui/styles.css'), 'utf8');
    const felt = /^\.table-felt \{([^}]*)\}/m.exec(css)?.[1] ?? '';
    expect(/background-color:\s*(#[0-9a-f]{6})/i.exec(felt)?.[1]?.toUpperCase(), felt).toBe(
      BRAND.felt,
    );
    expect(/border:\s*\d+px solid (#[0-9a-f]{6})/i.exec(felt)?.[1]?.toUpperCase(), felt).toBe(
      BRAND.rail,
    );
  });
});
