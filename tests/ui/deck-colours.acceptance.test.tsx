// @vitest-environment happy-dom
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { completedHand } from '../../src/table/session';
import { decisionRecord } from '../../src/table/hand-record';
import { storedReviewEntries } from '../../src/table/review';
import { DEFAULT_SETTINGS, type Settings } from '../../src/table/settings';
import { SUIT_COLOURS, SUIT_NAMES, type SuitName } from '../../src/ui/cards/card-art';
import { DeckColoursContext } from '../../src/ui/cards/PlayingCard';
import { SettingsDialog } from '../../src/ui/settings/SettingsDialog';
import {
  deckColoursOf,
  SettingsScreen,
  withDeckColours,
} from '../../src/ui/settings/SettingsScreen';
import { TableView } from '../../src/ui/table/Table';
import { SHOWDOWN } from '../support/table-scenarios';

// TASK-12.7 (SPEC-01 to SPEC-04): the Deck colours setting and the App-root context it feeds.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = (): void => undefined;
const occurrences = (text: string, part: string): number => text.split(part).length - 1;
const FIELDSET = '<fieldset class="settings-choice"><legend>Deck colours</legend>';
const STYLES_LABEL = 'Show opponent styles at the table';

interface Radio {
  attrs: Record<string, string>;
  label: string;
}

/** The Display section's markup: from its heading to the Your data heading. */
function displayOf(markup: string, level: 2 | 3): string {
  const start = markup.indexOf(`<h${level} id="settings-display">Display</h${level}>`);
  const end = markup.indexOf(`<h${level} id="settings-data">`);
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  return markup.slice(start, end);
}

/** Each radio in the Deck colours fieldset: its attribute set and the text of its label. */
function deckRadios(display: string): Radio[] {
  const fieldset = display.slice(display.indexOf(FIELDSET), display.indexOf('</fieldset>'));
  return [...fieldset.matchAll(/<label><input ([^>]*?)\/>(.*?)<\/label>/gs)].map(
    ([, attrs = '', label = '']) => ({
      attrs: Object.fromEntries(
        [...attrs.matchAll(/([a-z-]+)="([^"]*)"/g)].map(([, k = '', v = '']) => [k, v]),
      ),
      label,
    }),
  );
}

function expectDeckGroup(display: string, checked: string, disabled: boolean): void {
  expect(occurrences(display, FIELDSET)).toBe(1);
  expect(display.indexOf(FIELDSET)).toBeLessThan(display.indexOf(STYLES_LABEL));
  const radios = deckRadios(display);
  expect(radios.map((r) => r.label)).toEqual(['Two-colour', 'Four-colour']);
  expect(radios.map((r) => r.attrs.value)).toEqual(['two-colour', 'four-colour']);
  for (const radio of radios) {
    expect(radio.attrs.type).toBe('radio');
    expect(radio.attrs.name).toBe('deck-colours');
    expect('checked' in radio.attrs).toBe(radio.attrs.value === checked);
    expect('disabled' in radio.attrs).toBe(disabled);
  }
}

const screenMarkup = (settings: Settings | undefined): string =>
  renderToString(
    <SettingsScreen onHome={noop} version="1.2.0" settings={settings} onSettingsChange={noop} />,
  );

describe('Deck colours setting', () => {
  it('Display offers Deck colours with Two-colour selected by default on the screen and in the overlay', () => {
    expect(DEFAULT_SETTINGS.fourColourDeck).toBe(false);
    expect(deckColoursOf(undefined)).toBe('two-colour');

    expectDeckGroup(displayOf(screenMarkup(DEFAULT_SETTINGS), 2), 'two-colour', false);
    expectDeckGroup(
      displayOf(screenMarkup({ ...DEFAULT_SETTINGS, fourColourDeck: true }), 2),
      'four-colour',
      false,
    );
    expectDeckGroup(displayOf(screenMarkup(undefined), 2), 'two-colour', true);

    const overlay = renderToString(
      <SettingsDialog
        settings={DEFAULT_SETTINGS}
        saveFailed={false}
        onSettingsChange={noop}
        onClose={noop}
      />,
    );
    expectDeckGroup(displayOf(overlay, 3), 'two-colour', false);
  });
});

const roots: { root: Root; container: HTMLElement }[] = [];

afterEach(() => {
  for (const { root, container } of roots.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
});

function mount(
  settings: Settings | undefined,
  onSettingsChange: (s: Settings) => void,
): HTMLElement {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  roots.push({ root, container });
  act(() => {
    root.render(
      <SettingsScreen onHome={noop} settings={settings} onSettingsChange={onSettingsChange} />,
    );
  });
  return container;
}

function radio(container: HTMLElement, value: string): HTMLInputElement {
  const el = container.querySelector<HTMLInputElement>(
    `input[type="radio"][name="deck-colours"][value="${value}"]`,
  );
  if (el === null) throw new Error(`No ${value} radio`);
  return el;
}

const S: Settings = {
  defaultSpeed: 'realistic',
  autoOpenReview: false,
  showOpponentStyles: false,
  fourColourDeck: false,
  botBanter: false,
  cardBack: 'blue',
};

it('choosing a deck sends the whole record with only fourColourDeck changed and nothing while loading', () => {
  const spy = vi.fn<(s: Settings) => void>();
  const fourColour = radio(mount(S, spy), 'four-colour');
  act(() => fourColour.click());
  expect(spy).toHaveBeenCalledTimes(1);
  expect(spy).toHaveBeenLastCalledWith({ ...S, fourColourDeck: true });

  const spy2 = vi.fn<(s: Settings) => void>();
  const twoColour = radio(mount({ ...S, fourColourDeck: true }, spy2), 'two-colour');
  act(() => twoColour.click());
  expect(spy2).toHaveBeenCalledTimes(1);
  expect(spy2).toHaveBeenLastCalledWith({ ...S, fourColourDeck: false });

  const spy3 = vi.fn<(s: Settings) => void>();
  const loading = mount(undefined, spy3);
  for (const value of ['two-colour', 'four-colour']) {
    const el = radio(loading, value);
    act(() => el.click());
    act(() => {
      el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
  }
  expect(spy3).not.toHaveBeenCalled();

  expect(withDeckColours(undefined, 'four-colour')).toBeUndefined();
  const before = { ...S };
  const next = withDeckColours(S, 'four-colour');
  expect(next).not.toBe(S);
  expect(next).toEqual({ ...S, fourColourDeck: true });
  expect(S).toEqual(before);
  expect(deckColoursOf({ ...S, fourColourDeck: true })).toBe('four-colour');
});

interface Face {
  card: string;
  deck: string;
  suit: SuitName;
  fill: string;
}

/** Every face card in the markup (card backs skipped). */
function faces(markup: string): Face[] {
  return [
    ...markup.matchAll(
      /<svg [^>]*data-card="([^"]+)" data-deck="([^"]*)"[^>]*>.*?<g data-part="suit" data-suit="([a-z]+)"[^>]*fill="([^"]+)"/gs,
    ),
  ]
    .filter(([, card]) => card !== 'back')
    .map(([, card = '', deck = '', suit = '', fill = '']) => ({
      card,
      deck,
      suit: suit as SuitName,
      fill,
    }));
}

function renderShowdown(settings: Settings): string {
  const hand = completedHand(SHOWDOWN);
  if (hand === null) throw new Error('Hand not complete');
  const review = {
    entries: storedReviewEntries(hand, hand.userDecisions.map(decisionRecord)),
    open: true,
  };
  return renderToString(
    <DeckColoursContext.Provider value={deckColoursOf(settings)}>
      <TableView table={SHOWDOWN} onAct={noop} onLeave={noop} review={review} />
    </DeckColoursContext.Provider>,
  );
}

function boardOf(markup: string): string {
  const start = markup.indexOf('aria-label="Board"');
  expect(start).toBeGreaterThanOrEqual(0);
  return markup.slice(start, markup.indexOf('</div>', start));
}

function panelOf(markup: string): string {
  const panels = [...markup.matchAll(/<aside[^>]*>(.*?)<\/aside>/gs)];
  expect(panels).toHaveLength(1);
  return panels[0]?.[1] ?? '';
}

const fillOf = (part: string, card: string): string | undefined =>
  faces(part).find((f) => f.card === card)?.fill;

it('the saved deck colours every card on the table and in the review panel', () => {
  const four = renderShowdown({ ...DEFAULT_SETTINGS, fourColourDeck: true });
  const all = faces(four);
  expect(all.length).toBeGreaterThan(0);
  for (const face of all) {
    expect(face.deck).toBe('four-colour');
    expect(face.fill).toBe(SUIT_COLOURS['four-colour'][SUIT_NAMES.indexOf(face.suit)]);
  }
  for (const part of [boardOf(four), panelOf(four)]) {
    expect(fillOf(part, '4c')).toBe('#1D6B35');
    expect(fillOf(part, '9d')).toBe('#1D4ED8');
  }

  const two = renderShowdown(DEFAULT_SETTINGS);
  for (const face of faces(two)) expect(face.deck).toBe('two-colour');
  for (const part of [boardOf(two), panelOf(two)]) {
    expect(fillOf(part, '4c')).toBe('#111111');
    expect(fillOf(part, '9d')).toBe('#B42318');
  }
});

/** Every .tsx file under dir, recursively. */
function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return tsxFiles(path);
    return entry.name.endsWith('.tsx') ? [path] : [];
  });
}

it('every PlayingCard in the app reads the deck from the App root context', () => {
  const sources = tsxFiles('src/ui')
    .filter((path) => !path.startsWith(join('src', 'ui', 'cards')))
    .map((path) => readFileSync(path, 'utf8'));
  const elements = sources.flatMap((source) => [...source.matchAll(/<PlayingCard\b[^>]*>/g)]);
  expect(elements.length).toBeGreaterThanOrEqual(11);
  for (const [element] of elements) expect(element).not.toContain('deck=');

  expect(readFileSync('src/ui/App.tsx', 'utf8')).toContain(
    '<DeckColoursContext.Provider value={deckColoursOf(settings)}>',
  );
});
