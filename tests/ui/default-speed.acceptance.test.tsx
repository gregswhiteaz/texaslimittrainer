import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../../src/table/settings';
import { SettingsScreen, withDefaultSpeed } from '../../src/ui/settings/SettingsScreen';

// TASK-12.5 (SPEC-01, SPEC-07): the Default speed radios in the Settings Play section.

const noop = (): void => undefined;
const occurrences = (text: string, part: string): number => text.split(part).length - 1;
const PLAY = '<h2 id="settings-play">Play</h2>';
const FIELDSET = '<fieldset class="settings-choice"><legend>Default speed</legend>';

interface Radio {
  attrs: Record<string, string>;
  label: string;
}

/** Each radio in the Default speed fieldset: its attribute set and the text of its label. */
function radios(markup: string): Radio[] {
  const fieldset = /<fieldset class="settings-choice">(.*?)<\/fieldset>/s.exec(markup)?.[1] ?? '';
  return [...fieldset.matchAll(/<label><input ([^>]*?)\/>(.*?)<\/label>/gs)].map(
    ([, attrs = '', label = '']) => ({
      attrs: Object.fromEntries(
        [...attrs.matchAll(/([a-z-]+)="([^"]*)"/g)].map(([, k = '', v = '']) => [k, v]),
      ),
      label,
    }),
  );
}

function render(settings: Settings | undefined, withHandler: boolean): string {
  return renderToString(
    withHandler ? (
      <SettingsScreen onHome={noop} version="1.2.0" settings={settings} onSettingsChange={noop} />
    ) : (
      <SettingsScreen onHome={noop} version="1.2.0" settings={settings} />
    ),
  );
}

function expectRadios(markup: string, checked: string, disabled: boolean): void {
  expect(occurrences(markup, 'name="default-speed"')).toBe(2);
  const found = radios(markup);
  expect(found.map((r) => r.label)).toEqual(['Rapid', 'Realistic']);
  expect(found.map((r) => r.attrs)).toEqual(
    ['rapid', 'realistic'].map((value) => ({
      type: 'radio',
      name: 'default-speed',
      value,
      ...(value === checked ? { checked: '' } : {}),
      ...(disabled ? { disabled: '' } : {}),
    })),
  );
}

describe('Default speed', () => {
  it('Default speed offers Rapid and Realistic with Rapid selected by default and is disabled while loading', () => {
    const fresh = render(DEFAULT_SETTINGS, true);
    expect(occurrences(fresh, FIELDSET)).toBe(1);
    expect(occurrences(fresh, PLAY + FIELDSET)).toBe(1);
    expect(fresh.indexOf(FIELDSET)).toBeLessThan(fresh.indexOf('<h2 id="settings-display">'));
    expectRadios(fresh, 'rapid', false);

    expectRadios(
      render({ ...DEFAULT_SETTINGS, defaultSpeed: 'realistic' }, true),
      'realistic',
      false,
    );

    expectRadios(render(undefined, true), 'rapid', true);
    expectRadios(render(undefined, false), 'rapid', true);
  });

  it('withDefaultSpeed merges into the current record and gives nothing while loading', () => {
    const S: Settings = {
      defaultSpeed: 'rapid',
      autoOpenReview: false,
      showOpponentStyles: false,
      fourColourDeck: true,
      botBanter: false,
      cardBack: 'blue',
    };
    const copy = { ...S };
    const next = withDefaultSpeed(S, 'realistic');
    expect(next).toEqual({ ...S, defaultSpeed: 'realistic' });
    expect(next).not.toBe(S);
    expect(S).toEqual(copy);
    expect(withDefaultSpeed(undefined, 'realistic')).toBeUndefined();
  });
});
