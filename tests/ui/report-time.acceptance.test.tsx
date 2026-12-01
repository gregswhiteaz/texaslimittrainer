import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EMPTY_STYLE_COUNTS } from '../../src/stats/style-stats';
import { seatSession } from '../../src/table/session';
import { sessionRecord } from '../../src/table/session-record';
import { sessionReport, type SessionReport } from '../../src/table/session-report';
import { ReportScreen } from '../../src/ui/report/ReportScreen';

// TASK-10.11: the report screen's Time and pace row (D-5).

const SESSION_ID = '0123456789abcdef0123456789abcdef';
const STARTED = new Date('2026-12-01T10:00:00Z');
const ENDED = new Date('2026-12-01T11:50:00Z');
const ROW = '<dl class="report-kpis report-times" aria-label="Time and pace">';
const TILE =
  /<div class="report-time" data-time="(\w+)"><dt>([^<]*)<\/dt><dd>([^<]*)<\/dd><\/div>/g;

/** A cash report of `handsPlayed` hands, with a style section and error rates so every row renders. */
function report(handsPlayed: number, playingMs?: number): SessionReport {
  const record = sessionRecord(
    { ...seatSession(), handNumber: handsPlayed + 1 },
    { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: ENDED, playingMs },
  );
  return {
    ...sessionReport(record, ENDED),
    style: EMPTY_STYLE_COUNTS,
    errors: { major: 3, minor: 6 },
  };
}

const html = (r: SessionReport): string => renderToString(<ReportScreen report={r} />);
const tiles = (markup: string): string[][] =>
  [...markup.matchAll(TILE)].map(([, key, label, value]) => [key, label, value] as string[]);
const classed = (markup: string, cls: string): string[] =>
  markup.match(new RegExp(`<div class="${cls}"[^>]*>.*?</div>`, 'g')) ?? [];

describe('report time acceptance', () => {
  it('the report screen shows playing time and hands per hour in a Time and pace row', () => {
    const markup = html(report(300, 5_400_000));
    // (a) one row with both tiles.
    expect(markup.split(ROW)).toHaveLength(2);
    expect(tiles(markup)).toEqual([
      ['time', 'Playing time', '1 h 30 min'],
      ['pace', 'Hands per hour', '200'],
    ]);
    // (b) after the rates row, before the style section.
    const rates = markup.indexOf('<dl class="report-kpis report-rates"');
    const row = markup.indexOf(ROW);
    const style = markup.indexOf('report-style');
    expect(rates).toBeGreaterThan(-1);
    expect(style).toBeGreaterThan(-1);
    expect(rates).toBeLessThan(row);
    expect(row).toBeLessThan(style);
    // (c) the Result and rate tiles are unchanged by the field.
    const plain = html(report(300));
    expect(classed(markup, 'report-kpi')).toEqual(classed(plain, 'report-kpi'));
    expect(classed(markup, 'report-rate')).toEqual(classed(plain, 'report-rate'));
    expect(classed(markup, 'report-kpi')).toHaveLength(3);
    expect(classed(markup, 'report-rate')).toHaveLength(3);
    // (d) no row without playingMs.
    expect(plain).not.toContain('report-times');
    expect(plain).not.toContain('Playing time');
    // (e) under 10 hands: Playing time only.
    expect(tiles(html(report(9, 300_000)))).toEqual([['time', 'Playing time', '5 min']]);
  });
});
