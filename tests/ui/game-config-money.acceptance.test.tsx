import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SESSION_CONFIG,
  resolveSessionConfig,
  type SessionConfig,
} from '../../src/table/session';
import { GameConfigScreen } from '../../src/ui/config/GameConfigScreen';

// TASK-10.19 SPEC-03: Game Config's stake list and buy-in read with thousands separators. The app's stakes stop
// at $20 / $40, so the test adds a $600 / $1,200 stake (A-3).

vi.mock('../../src/table/session', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/table/session')>();
  return {
    ...real,
    CASH_STAKES: Object.freeze([
      ...real.CASH_STAKES,
      Object.freeze({ smallBet: 600, bigBet: 1200 }),
    ]),
  };
});

const render = (config: SessionConfig): string =>
  renderToString(
    <GameConfigScreen config={config} onStart={() => undefined} onCancel={() => undefined} />,
  ).replace(/<!-- -->/g, '');

const stakeSelect = (html: string): string =>
  /<select id="config-stake"[\s\S]*?<\/select>/.exec(html)?.[0] ?? '';
const optionTexts = (select: string): string[] =>
  [...select.matchAll(/<option[^>]*>(.*?)<\/option>/g)].map(([, t = '']) => t);
const selectedTexts = (select: string): string[] =>
  [...select.matchAll(/<option[^>]*selected=""[^>]*>(.*?)<\/option>/g)].map(([, t = '']) => t);
const buyInValue = (html: string): string | undefined =>
  /<dt>Buy-in<\/dt><dd>(.*?)<\/dd>/.exec(html)?.[1];

describe('Game Config money acceptance', () => {
  it('the stake list and buy-in read with thousands separators', () => {
    const html = render({ ...DEFAULT_SESSION_CONFIG, stake: { smallBet: 600, bigBet: 1200 } });
    const select = stakeSelect(html);
    expect(optionTexts(select)).toEqual([
      '$2 / $4',
      '$3 / $6',
      '$4 / $8',
      '$6 / $12',
      '$10 / $20',
      '$20 / $40',
      '$600 / $1,200',
    ]);
    expect(selectedTexts(select)).toEqual(['$600 / $1,200']);
    expect(buyInValue(html)).toBe('$24,000 (20 big bets)');
    expect(html).not.toMatch(/\$\d{4}/);

    expect(buyInValue(render(DEFAULT_SESSION_CONFIG))).toBe('$160 (20 big bets)');

    const sitAndGo = render(resolveSessionConfig({ gameType: 'sit-and-go' }));
    expect(buyInValue(sitAndGo)).toBeUndefined();
    expect(sitAndGo).not.toContain('$');
  });
});
