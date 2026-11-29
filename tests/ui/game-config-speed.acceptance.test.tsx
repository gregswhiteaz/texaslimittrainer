import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { LastConfig } from '../../src/table/last-config';
import { DEFAULT_SESSION_CONFIG, type SessionConfig } from '../../src/table/session';
import { GameConfigScreen } from '../../src/ui/config/GameConfigScreen';

// TASK-2.11: Game Config's Speed is a Rapid / Realistic choice that starts at the config's speed.

const AC1: LastConfig = {
  gameType: 'cash',
  players: 9,
  stake: { smallBet: 10, bigBet: 20 },
  preset: 'Tough',
  styles: ['Maniac', 'TAG', 'TAG', 'TAG', 'TAG', 'Rock', 'TAG', 'TAG'],
};

const render = (config: SessionConfig, last?: LastConfig): string =>
  renderToString(
    <GameConfigScreen
      config={config}
      onStart={() => undefined}
      onCancel={() => undefined}
      {...(last === undefined ? {} : { last })}
    />,
  ).replace(/<!-- -->/g, '');

const radios = (html: string, name: string): string[] =>
  (html.match(/<input[^>]*type="radio"[^>]*>/g) ?? []).filter((r) => r.includes(`name="${name}"`));
const checked = (html: string, name: string): string[] =>
  radios(html, name)
    .filter((r) => r.includes('checked=""'))
    .map((r) => /value="([^"]*)"/.exec(r)?.[1] ?? '');

describe('Game Config speed acceptance (TASK-2.11)', () => {
  it('speed offers exactly Rapid and Realistic with Rapid checked', () => {
    const html = render(DEFAULT_SESSION_CONFIG);

    expect(html).toContain('<dt><span id="config-speed">Speed</span></dt>');
    const groups = html.match(/<div role="radiogroup" aria-labelledby="config-speed"[^>]*>/g) ?? [];
    expect(groups).toEqual([
      '<div role="radiogroup" aria-labelledby="config-speed" class="config-choice">',
    ]);
    const group = /<div role="radiogroup" aria-labelledby="config-speed"[^>]*>(.*?)<\/div>/.exec(
      html,
    )?.[1];
    const options = [...(group ?? '').matchAll(/<label><input([^>]*)>([^<]*)<\/label>/g)].map(
      ([, input = '', label]) => [/value="([^"]*)"/.exec(input)?.[1], label],
    );
    expect(options).toEqual([
      ['rapid', 'Rapid'],
      ['realistic', 'Realistic'],
    ]);
    expect(radios(html, 'speed')).toHaveLength(2);
    expect(checked(html, 'speed')).toEqual(['rapid']);
  });

  it('the checked speed follows the config whatever the last configuration', () => {
    const realistic = render({ ...DEFAULT_SESSION_CONFIG, speed: 'realistic' }, AC1);
    expect(checked(realistic, 'speed')).toEqual(['realistic']);
    const rapid = render({ ...DEFAULT_SESSION_CONFIG, speed: 'rapid' }, AC1);
    expect(checked(rapid, 'speed')).toEqual(['rapid']);

    for (const html of [realistic, rapid]) {
      expect(checked(html, 'game-type')).toEqual(['cash']);
      expect(checked(html, 'line-up')).toEqual(['Tough']);
      expect(html).toMatch(/<option value="9" selected="">9<\/option>/);
      expect(html).toMatch(/<option value="10\/20" selected="">\$10 \/ \$20<\/option>/);
    }
    expect(checked(render({ ...DEFAULT_SESSION_CONFIG, speed: 'realistic' }), 'speed')).toEqual([
      'realistic',
    ]);
  });
});
