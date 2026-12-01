import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { countText } from '../../src/stats/trends';
import { actionLabel } from '../../src/table/action-bar';
import { amountText, amountUnit, chips, dollars, groupDigits } from '../../src/table/money';
import { decisionRecord } from '../../src/table/hand-record';
import { resultText, reviewSummary, storedReviewEntries } from '../../src/table/review';
import {
  DEFAULT_SESSION_CONFIG,
  completedHand,
  resolveSessionConfig,
  type CompletedHand,
} from '../../src/table/session';
import { lastActionText } from '../../src/table/table-view';
import { BustDialog } from '../../src/ui/table/BustDialog';
import { flopBetFinished } from '../support/table-scenarios';

const DOLLARS: readonly [number, string][] = [
  [0, '$0'],
  [4, '$4'],
  [999, '$999'],
  [1000, '$1,000'],
  [1240, '$1,240'],
  [12500, '$12,500'],
  [1000000, '$1,000,000'],
];
const CHIPS: readonly [number, string][] = [
  [20, '20'],
  [1500, '1,500'],
  [1200, '1,200'],
];

function expectFormats(): void {
  for (const [n, text] of DOLLARS) {
    expect(dollars(n)).toBe(text);
    expect(amountText(n, 'dollars')).toBe(text);
  }
  for (const [n, text] of CHIPS) {
    expect(chips(n)).toBe(text);
    expect(amountText(n, 'chips')).toBe(text);
  }
  expect(countText(1500)).toBe('1,500');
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

describe('money', () => {
  afterEach(() => {
    Number.prototype.toLocaleString = realToLocaleString;
    Intl.NumberFormat = RealNumberFormat;
    vi.unstubAllEnvs();
  });

  it('formats dollars and chips without reading the locale', () => {
    expectFormats();
    expect(amountUnit(resolveSessionConfig({ gameType: 'sit-and-go' }))).toBe('chips');
    expect(amountUnit(DEFAULT_SESSION_CONFIG)).toBe('dollars');
    vi.stubEnv('LANG', 'de_DE.UTF-8');
    vi.stubEnv('LC_ALL', 'de_DE.UTF-8');
    stubGermanLocale();
    expect((1240).toLocaleString()).toBe('1.240');
    expect(new Intl.NumberFormat().format(1500)).toBe('1.500');
    expectFormats();
  });

  it('groups every run of three digits from the right', () => {
    expect(groupDigits(100)).toBe('100');
    expect(groupDigits(10000)).toBe('10,000');
    expect(groupDigits(123456789)).toBe('123,456,789');
  });

  it('every table amount site groups thousands', () => {
    const raise = { seat: 3, street: 'preflop', type: 'raise', amount: 1200, added: 1200 } as const;
    expect(lastActionText(raise)).toBe('Raised to $1,200');
    expect(lastActionText(raise, 'chips')).toBe('Raised to 1,200');
    expect(resultText(1240)).toBe('You won $1,240');
    expect(resultText(-1240)).toBe('You lost $1,240');
    expect(
      renderToString(createElement(BustDialog, { amount: 1600, onLeave: () => undefined })),
    ).toContain('Rebuy for $1,600 to keep playing');
    expect(actionLabel({ seat: 5, type: 'bet', amount: 1000 })).toBe('Bet $1,000');
  });

  it('review text uses the given unit and defaults to dollars', () => {
    expect(resultText(1240, 'chips')).toBe('You won 1,240');
    expect(resultText(-80, 'chips')).toBe('You lost 80');
    expect(resultText(0, 'chips')).toBe('You broke even');
    expect(resultText(1240)).toBe('You won $1,240');
    const hand = completedHand(flopBetFinished('sit-and-go')) as CompletedHand;
    expect(reviewSummary(hand, 1, 'chips').resultText).toBe('You lost 80');
    const decisions = hand.userDecisions.map(decisionRecord);
    expect(storedReviewEntries(hand, decisions, 'chips')[0]?.userActionText).toBe('Call 40');
    expect(storedReviewEntries(hand, decisions)[0]?.userActionText).toBe('Call $40');
  });
});
