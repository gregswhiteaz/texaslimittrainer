import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { configPrefill, parseLastConfig, type LastConfig } from '../../src/table/last-config';
import { CASH_STAKES, DEFAULT_SESSION_CONFIG } from '../../src/table/session';
import { GameConfigScreen } from '../../src/ui/config/GameConfigScreen';

// TASK-2.10: Game Config's initial state comes from the last started session's record.

const AC1: LastConfig = {
  gameType: 'cash',
  players: 9,
  stake: { smallBet: 10, bigBet: 20 },
  preset: 'Tough',
  styles: ['Maniac', 'TAG', 'TAG', 'TAG', 'TAG', 'Rock', 'TAG', 'TAG'],
};
const SIT_AND_GO: LastConfig = {
  gameType: 'sit-and-go',
  players: 4,
  preset: 'Soft',
  styles: ['Calling station', 'Rock', 'Calling station'],
};
const MIXED_6 = ['TAG', 'Calling station', 'Maniac', 'Rock', 'TAG'] as const;

const render = (last?: LastConfig | null): string =>
  renderToString(
    <GameConfigScreen
      config={DEFAULT_SESSION_CONFIG}
      onStart={() => undefined}
      onCancel={() => undefined}
      {...(last === undefined ? {} : { last })}
    />,
  ).replace(/<!-- -->/g, '');

const radios = (html: string): string[] => html.match(/<input[^>]*type="radio"[^>]*>/g) ?? [];
const checked = (html: string, name: string): string[] =>
  radios(html)
    .filter((r) => r.includes(`name="${name}"`) && r.includes('checked=""'))
    .map((r) => /value="([^"]*)"/.exec(r)?.[1] ?? '');
const selectById = (html: string, id: string): string | undefined =>
  new RegExp(`<select id="${id}"[\\s\\S]*?</select>`).exec(html)?.[0];
const optionTexts = (select: string): string[] =>
  [...select.matchAll(/<option[^>]*>(.*?)<\/option>/g)].map(([, t = '']) => t);
const selectedTexts = (select: string): string[] =>
  [...select.matchAll(/<option[^>]*selected=""[^>]*>(.*?)<\/option>/g)].map(([, t = '']) => t);
const botRows = (html: string): string[] =>
  [...html.matchAll(/<li>(.*?)<\/li>/g)]
    .map(([, row = '']) => row)
    .filter((row) => !row.startsWith('<span class="seat-label">You<'));
const rowName = (row: string): string =>
  /<span class="seat-name">(.*?)<\/span>/.exec(row)?.[1] ?? '';
const speedValue = (html: string): string | undefined =>
  /<input[^>]*name="speed"[^>]*checked=""[^>]*>([^<]*)<\/label>/.exec(html)?.[1];
const buyInValue = (html: string): string | undefined =>
  /<dt>Buy-in<\/dt><dd>(.*?)<\/dd>/.exec(html)?.[1];

describe('Game Config pre-fill acceptance (TASK-2.10)', () => {
  it("game config renders the last configuration's game type, size, stake, preset and seat styles", () => {
    const html = render(AC1);
    expect(checked(html, 'game-type')).toEqual(['cash']);
    expect(selectedTexts(selectById(html, 'config-players') ?? '')).toEqual(['9']);
    expect(selectedTexts(selectById(html, 'config-stake') ?? '')).toEqual(['$10 / $20']);
    expect(checked(html, 'line-up')).toEqual(['Tough']);
    const rows = botRows(html);
    expect(rows.map(rowName)).toEqual(['Ava', 'Ben', 'Cal', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal']);
    expect(rows.map((row) => selectedTexts(row))).toEqual(
      [
        'Maniac',
        'Tight-aggressive',
        'Tight-aggressive',
        'Tight-aggressive',
        'Tight-aggressive',
        'Rock',
        'Tight-aggressive',
        'Tight-aggressive',
      ].map((t) => [t]),
    );
    expect(speedValue(html)).toBe('Rapid');

    const sng = render(SIT_AND_GO);
    expect(checked(sng, 'game-type')).toEqual(['sit-and-go']);
    expect(selectById(sng, 'config-stake')).toBeUndefined();
    expect(selectedTexts(selectById(sng, 'config-players') ?? '')).toEqual(['4']);
    expect(checked(sng, 'line-up')).toEqual(['Soft']);
    expect(botRows(sng).map((row) => selectedTexts(row))).toEqual([
      ['Calling station'],
      ['Rock'],
      ['Calling station'],
    ]);
  });

  it('with no last configuration game config shows the first-use defaults', () => {
    const omitted = render();
    const none = render(null);
    expect(none).toBe(omitted);
    expect(checked(omitted, 'game-type')).toEqual(['cash']);
    expect(selectedTexts(selectById(omitted, 'config-players') ?? '')).toEqual(['6 (6-max)']);
    expect(selectedTexts(selectById(omitted, 'config-stake') ?? '')).toEqual(['$4 / $8']);
    expect(checked(omitted, 'line-up')).toEqual(['Mixed']);
    expect(botRows(omitted).map((row) => selectedTexts(row))).toEqual([
      ['Tight-aggressive'],
      ['Calling station'],
      ['Maniac'],
      ['Rock'],
      ['Tight-aggressive'],
    ]);
    expect(speedValue(omitted)).toBe('Rapid');
  });

  it('a stored stake outside the six cash stakes is shown and started as $4 / $8', () => {
    const raw = { gameType: 'cash', players: 6, preset: 'Mixed', styles: [...MIXED_6] };
    const html = render(parseLastConfig({ ...raw, stake: { smallBet: 5, bigBet: 10 } }));
    const stake = selectById(html, 'config-stake') ?? '';
    expect(selectedTexts(stake)).toEqual(['$4 / $8']);
    expect(optionTexts(stake)).not.toContain('$5 / $10');
    expect(html).not.toContain('$5 / $10');
    expect(buyInValue(html)).toBe('$160 (20 big bets)');

    const stakeOf = (stored: unknown) =>
      configPrefill(DEFAULT_SESSION_CONFIG, parseLastConfig(stored)).stake;
    for (const bad of [
      { smallBet: 5, bigBet: 10 },
      { smallBet: 4, bigBet: 9 },
      { smallBet: 4, bigBet: '8' },
      null,
    ]) {
      expect(stakeOf({ ...raw, stake: bad })).toBe(CASH_STAKES[2]);
    }
    expect(stakeOf(raw)).toBe(CASH_STAKES[2]);
    expect(stakeOf({ ...raw, stake: { smallBet: 4, bigBet: 8, extra: 1 } })).toBe(CASH_STAKES[2]);
    expect(stakeOf({ ...raw, stake: { smallBet: 10, bigBet: 20 } })).toBe(CASH_STAKES[4]);
  });
});
