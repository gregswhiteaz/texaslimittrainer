import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import logoUrl from '../../src/assets/tlh-logo.jpg';
import type { TableState } from '../../src/table/session';
import { DEFAULT_SETTINGS, parseSettings, type Settings } from '../../src/table/settings';
import { BACK_FRAME } from '../../src/ui/cards/card-art';
import { CardBack, CardBackContext } from '../../src/ui/cards/PlayingCard';
import { cardBackOf } from '../../src/ui/settings/SettingsScreen';
import { TableView } from '../../src/ui/table/Table';
import { PREFLOP, SHOWDOWN, TEN_SEAT_FLOP } from '../support/table-scenarios';

// TASK-14.3 (SPEC-06 to SPEC-08, A-3): every face-down card reads the stored card back.

const noop = (): void => undefined;
const OLD_RECORD = {
  defaultSpeed: 'realistic',
  autoOpenReview: false,
  showOpponentStyles: true,
  fourColourDeck: true,
  botBanter: true,
};

const table = (state: TableState): React.JSX.Element => (
  <TableView table={state} onAct={noop} onLeave={noop} />
);

const renderWith = (settings: Settings | undefined, state: TableState): string =>
  renderToStaticMarkup(
    <CardBackContext.Provider value={cardBackOf(settings)}>
      {table(state)}
    </CardBackContext.Provider>,
  );

/** Every face-down card's full `<svg>…</svg>` markup. */
const backs = (markup: string): string[] =>
  markup.match(/<svg[^>]*data-card="back"[^>]*>.*?<\/svg>/gs) ?? [];

const backOf = (svg: string): string | undefined => /\sdata-back="([^"]*)"/.exec(svg)?.[1];

function expectAllBacks(markup: string, back: 'blue' | 'logo'): void {
  const all = backs(markup);
  expect(all.length).toBeGreaterThan(0);
  for (const svg of all) {
    expect(backOf(svg)).toBe(back);
    expect(svg.includes('data-part="lattice"')).toBe(back === 'blue');
  }
}

describe('card back setting', () => {
  it('every face-down card draws the stored card back', () => {
    const blues = [DEFAULT_SETTINGS, undefined, parseSettings(OLD_RECORD)];
    for (const state of [PREFLOP, SHOWDOWN, TEN_SEAT_FLOP]) {
      for (const settings of blues) expectAllBacks(renderWith(settings, state), 'blue');
      expectAllBacks(renderWith({ ...DEFAULT_SETTINGS, cardBack: 'logo' }, state), 'logo');
      expectAllBacks(renderToStaticMarkup(table(state)), 'blue');
    }

    const override = renderToStaticMarkup(
      <CardBackContext.Provider value="blue">
        <CardBack back="logo" />
      </CardBackContext.Provider>,
    );
    expect(backOf(override)).toBe('logo');
    expect(override).not.toContain('data-part="lattice"');
  });

  it('a Logo setting draws the v1.0.0 logo back unchanged', () => {
    const logo = renderToStaticMarkup(<CardBack size="small" back="logo" />);
    const images = logo.match(/<image[^>]*>/g) ?? [];
    expect(images).toHaveLength(1);
    expect(images[0]).toContain('data-part="logo"');
    expect(images[0]).toContain(`href="${logoUrl}"`);
    expect(logo).toMatch(new RegExp(`<rect[^>]*fill="none"[^>]*stroke="${BACK_FRAME}"`));

    const all = backs(renderWith({ ...DEFAULT_SETTINGS, cardBack: 'logo' }, PREFLOP));
    expect(all.length).toBeGreaterThan(0);
    for (const svg of all) expect(svg).toBe(logo);
  });

  /** Every .tsx file under dir, recursively. */
  function tsxFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return tsxFiles(path);
      return entry.name.endsWith('.tsx') ? [path] : [];
    });
  }

  it('every CardBack in the app reads the App root context', () => {
    const sources = tsxFiles('src/ui')
      .filter((path) => !path.startsWith(join('src', 'ui', 'cards')))
      .map((path) => readFileSync(path, 'utf8'));
    const elements = sources.flatMap((source) => [...source.matchAll(/<CardBack\b[^>]*>/g)]);
    expect(elements.length).toBeGreaterThan(0);
    for (const [element] of elements) expect(element).not.toContain('back=');

    expect(readFileSync('src/ui/App.tsx', 'utf8')).toContain(
      '<CardBackContext.Provider value={cardBackOf(settings)}>',
    );
  });
});
