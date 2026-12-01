import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { parseSessionReport, type SessionReport } from '../../src/table/session-report';
import { ReportScreen } from '../../src/ui/report/ReportScreen';

// TASK-10.19 SPEC-01, SPEC-02: the Session Report reads amounts and counts with thousands separators.

const BASE = {
  sessionId: 'a'.repeat(32),
  startedAt: '2026-12-01T10:00:00.000Z',
  endedAt: '2026-12-01T11:00:00.000Z',
  players: 6,
};

const html = (report: SessionReport): string =>
  renderToString(<ReportScreen report={report} />).replace(/<!-- -->/g, '');
const visible = (markup: string): string => markup.replace(/<[^>]*>/g, ' ');
const headerLine = (markup: string): string | undefined =>
  /<p class="report-header-line">([^<]*)<\/p>/.exec(markup)?.[1];
const pairs = (markup: string): string[][] =>
  [...markup.matchAll(/<dt>([^<]*)<\/dt><dd>([^<]*)<\/dd>/g)].map(([, dt, dd]) => [
    dt as string,
    dd as string,
  ]);
const evidence = (markup: string): string[] =>
  [...markup.matchAll(/<span class="report-leak-evidence">([^<]*)<\/span>/g)].map(
    ([, text]) => text as string,
  );

const cash = (
  stake: number,
  handsPlayed: number,
  money: { rebuys: number; finalStack: number; result: number; bbPer100: number },
  extra: object = {},
): SessionReport =>
  parseSessionReport({
    ...BASE,
    gameType: 'cash',
    stake: { smallBet: stake, bigBet: 2 * stake },
    handsPlayed,
    cash: { buyIn: 40 * stake, ...money },
    ...extra,
  });

const sitAndGo = (stake: number, handsPlayed: number, finishingPosition: number): SessionReport =>
  parseSessionReport({
    ...BASE,
    gameType: 'sit-and-go',
    stake: { smallBet: stake, bigBet: 2 * stake },
    handsPlayed,
    cash: null,
    finishingPosition,
    playingMs: 3_600_000,
  });

describe('report money acceptance', () => {
  it('a cash report groups every amount and count', () => {
    const big = html(
      cash(
        600,
        1240,
        { rebuys: 0, finalStack: 25240, result: 1240, bbPer100: 0.1 },
        {
          playingMs: 3_600_000,
          errors: { major: 1, minor: 2 },
          hints: { hinted: 1240, decisions: 1500 },
          leakCounts: [
            { category: 'flop-facing-a-bet-call', decisions: 1500, errors: 1240, major: 1000 },
          ],
        },
      ),
    );
    expect(headerLine(big)).toBe('Cash · 6 players · $600/$1,200 · 1,240 hands');
    expect(pairs(big)).toEqual([
      ['Result', '+$1,240'],
      ['BB/100', '+0.1'],
      ['Rebuys', '0'],
      ['Hands played', '1,240'],
      ['Major errors /100', '0.1'],
      ['Minor errors /100', '0.2'],
      ['Hints used', '1,240 of 1,500 decisions (82.7%)'],
      ['Playing time', '1 h 0 min'],
      ['Hands per hour', '1,240'],
    ]);
    expect(evidence(big)).toEqual(['1,240 of 1,500 flop calls graded as errors']);
    expect(visible(big)).not.toMatch(/\d{4}/);

    const loss = html(
      cash(4, 1240, { rebuys: 1000, finalStack: 0, result: -160160, bbPer100: -1614.5 }),
    );
    expect(pairs(loss)).toEqual([
      ['Result', '-$160,160'],
      ['BB/100', '-1,614.5'],
      ['Rebuys', '1,000'],
    ]);
    expect(visible(loss)).not.toMatch(/\d{4}/);

    const one = html(cash(4, 1, { rebuys: 0, finalStack: 560, result: 400, bbPer100: 5000 }));
    expect(pairs(one)).toEqual([
      ['Result', '+$400'],
      ['BB/100', '+5,000.0'],
      ['Rebuys', '0'],
    ]);
    expect(headerLine(one)).toMatch(/ · \$4\/\$8 · 1 hand$/);
  });

  it('a sit-and-go report groups chips with no dollar sign', () => {
    const big = html(sitAndGo(1000, 1240, 2));
    expect(headerLine(big)).toBe('Sit-and-go · 6 players · 1,000/2,000 · 1,240 hands');
    expect(pairs(big)).toEqual([
      ['Result', '2nd of 6'],
      ['Playing time', '1 h 0 min'],
      ['Hands per hour', '1,240'],
    ]);
    expect(big).not.toContain('$');
    expect(visible(big)).not.toMatch(/\d{4}/);

    const inApp = html(sitAndGo(20, 47, 3));
    expect(headerLine(inApp)).toBe('Sit-and-go · 6 players · 20/40 · 47 hands');
    expect(inApp).not.toContain('$');
  });
});
