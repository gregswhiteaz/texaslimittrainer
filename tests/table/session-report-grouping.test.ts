import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { leakEvidence } from '../../src/stats/leaks';
import { DEFAULT_SESSION_CONFIG } from '../../src/table/session';
import {
  bbPer100,
  hintTile,
  parseSessionReport,
  rateTiles,
  reportView,
  signedDollars,
  signedTenths,
  timeTiles,
  type SessionReport,
} from '../../src/table/session-report';
import { GameConfigScreen } from '../../src/ui/config/GameConfigScreen';

// TASK-10.19 SPEC-05: the Report's and Game Config's text groups thousands through money.ts, not the locale.

const BASE = {
  sessionId: 'a'.repeat(32),
  startedAt: '2026-12-01T10:00:00.000Z',
  endedAt: '2026-12-01T11:00:00.000Z',
  players: 6,
};

function cashReport(
  smallBet: number,
  handsPlayed: number,
  finalStack: number,
  rebuys = 0,
): SessionReport {
  const bigBet = 2 * smallBet;
  const buyIn = 20 * bigBet;
  const result = finalStack - buyIn * (1 + rebuys);
  return parseSessionReport({
    ...BASE,
    gameType: 'cash',
    stake: { smallBet, bigBet },
    handsPlayed,
    cash: { buyIn, rebuys, finalStack, result, bbPer100: bbPer100(result, bigBet, handsPlayed) },
  });
}

const sitAndGo = (smallBet: number, handsPlayed: number): SessionReport =>
  parseSessionReport({
    ...BASE,
    gameType: 'sit-and-go',
    stake: { smallBet, bigBet: 2 * smallBet },
    handsPlayed,
    cash: null,
  });

const configText = (smallBet: number): [string[], string | undefined] => {
  const html = renderToString(
    createElement(GameConfigScreen, {
      config: { ...DEFAULT_SESSION_CONFIG, stake: { smallBet, bigBet: 2 * smallBet } },
      onStart: () => undefined,
      onCancel: () => undefined,
    }),
  ).replace(/<!-- -->/g, '');
  const select = /<select id="config-stake"[\s\S]*?<\/select>/.exec(html)?.[0] ?? '';
  const selected = [...select.matchAll(/<option[^>]*selected=""[^>]*>(.*?)<\/option>/g)].map(
    ([, t = '']) => t,
  );
  return [selected, /<dt>Buy-in<\/dt><dd>(.*?)<\/dd>/.exec(html)?.[1]];
};

function expectTexts(): void {
  const dollars: readonly [number, string][] = [
    [0, '$0'],
    [46, '+$46'],
    [-40, '-$40'],
    [999, '+$999'],
    [1240, '+$1,240'],
    [-1240, '-$1,240'],
    [-160160, '-$160,160'],
    [1234560, '+$1,234,560'],
  ];
  for (const [n, text] of dollars) expect(signedDollars(n)).toBe(text);
  const tenths: readonly [number, string][] = [
    [0, '0.0'],
    [2.7, '+2.7'],
    [-5, '-5.0'],
    [999.9, '+999.9'],
    [1234.5, '+1,234.5'],
    [-1500, '-1,500.0'],
    [5000, '+5,000.0'],
    [-1614.5, '-1,614.5'],
    [-0.1, '-0.1'],
  ];
  for (const [n, text] of tenths) expect(signedTenths(n)).toBe(text);

  expect(reportView(cashReport(4, 214, 160)).header).toBe('Cash · 6 players · $4/$8 · 214 hands');
  expect(reportView(cashReport(600, 1240, 25240)).header).toBe(
    'Cash · 6 players · $600/$1,200 · 1,240 hands',
  );
  expect(reportView(cashReport(4, 1, 560)).header).toBe('Cash · 6 players · $4/$8 · 1 hand');
  expect(reportView(sitAndGo(20, 47)).header).toBe('Sit-and-go · 6 players · 20/40 · 47 hands');
  expect(reportView(sitAndGo(1000, 1240)).header).toBe(
    'Sit-and-go · 6 players · 1,000/2,000 · 1,240 hands',
  );
  expect(reportView(cashReport(4, 1240, 0, 1000)).tiles.map((t) => t.value)).toEqual([
    '-$160,160',
    '-1,614.5',
    '1,000',
  ]);

  const withErrors = { ...cashReport(4, 1500, 160), errors: { major: 1, minor: 0 } };
  expect(rateTiles(withErrors)[0]).toEqual({ key: 'hands', label: 'Hands played', value: '1,500' });
  const hints = (hinted: number, decisions: number): string | undefined =>
    hintTile({ ...withErrors, hints: { hinted, decisions } })?.value;
  expect(hints(1, 1)).toBe('1 of 1 decision (100.0%)');
  expect(hints(1240, 1500)).toBe('1,240 of 1,500 decisions (82.7%)');
  const pace = (hands: number, playingMs: number): string | undefined =>
    timeTiles({ ...cashReport(4, hands, 160), playingMs }).find((t) => t.key === 'pace')?.value;
  expect(pace(9999, 36_000_000)).toBe('1,000');
  expect(pace(300, 5_400_000)).toBe('200');

  const category = 'flop-facing-a-bet-call' as const;
  expect(leakEvidence({ category, decisions: 1500, errors: 1240, major: 0 })).toBe(
    '1,240 of 1,500 flop calls graded as errors',
  );
  expect(leakEvidence({ category, decisions: 10, errors: 4, major: 0 })).toBe(
    '4 of 10 flop calls graded as errors',
  );

  expect(configText(4)).toEqual([['$4 / $8'], '$160 (20 big bets)']);
  expect(configText(600)[1]).toBe('$24,000 (20 big bets)');
}

const realToLocaleString = Number.prototype.toLocaleString;
const RealNumberFormat = Intl.NumberFormat;

/** Makes the default locale German (`1.240`) for anything that asks the runtime to format a number. */
function stubGermanLocale(): void {
  const german = new RealNumberFormat('de-DE');
  Number.prototype.toLocaleString = function (this: number): string {
    return german.format(this);
  };
  const GermanNumberFormat = function (
    _locales?: string | string[],
    options?: Intl.NumberFormatOptions,
  ): Intl.NumberFormat {
    return new RealNumberFormat('de-DE', options);
  } as unknown as typeof Intl.NumberFormat;
  GermanNumberFormat.supportedLocalesOf = RealNumberFormat.supportedLocalesOf;
  Intl.NumberFormat = GermanNumberFormat;
}

describe('session report grouping', () => {
  afterEach(() => {
    Number.prototype.toLocaleString = realToLocaleString;
    Intl.NumberFormat = RealNumberFormat;
  });

  it('report text groups thousands without reading the locale', () => {
    expectTexts();
    stubGermanLocale();
    expect((1240).toLocaleString()).toBe('1.240');
    expect(new Intl.NumberFormat().format(1500)).toBe('1.500');
    expectTexts();
  });
});
