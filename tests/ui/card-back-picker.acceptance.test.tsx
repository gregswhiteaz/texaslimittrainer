// @vitest-environment happy-dom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TableState } from '../../src/table/session';
import {
  CARD_BACKS,
  DEFAULT_SETTINGS,
  type CardBackSetting,
  type Settings,
} from '../../src/table/settings';
import { CardBack, CardBackContext } from '../../src/ui/cards/PlayingCard';
import { SettingsDialog } from '../../src/ui/settings/SettingsDialog';
import { SettingsContent, SettingsScreen, cardBackOf } from '../../src/ui/settings/SettingsScreen';
import { TableView } from '../../src/ui/table/Table';
import {
  FLOP_BET,
  PREFLOP,
  SHOWDOWN,
  TEN_SEAT_FLOP,
  TEN_SEAT_SHOWDOWN,
} from '../support/table-scenarios';

// TASK-14.2 (SPEC-01 to SPEC-06): the Card back picker in Settings.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = (): void => undefined;
const S: Settings = { ...DEFAULT_SETTINGS, defaultSpeed: 'realistic', fourColourDeck: true };
const NAMES = ['Logo', 'Blue', 'Green', 'Red'];
const STATES: readonly [string, TableState][] = [
  ['PREFLOP', PREFLOP],
  ['FLOP_BET', FLOP_BET],
  ['SHOWDOWN', SHOWDOWN],
  ['TEN_SEAT_FLOP', TEN_SEAT_FLOP],
  ['TEN_SEAT_SHOWDOWN', TEN_SEAT_SHOWDOWN],
];

const roots: { root: Root; container: HTMLElement }[] = [];

afterEach(() => {
  for (const { root, container } of roots.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
});

function mount(element: React.JSX.Element): HTMLElement {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  roots.push({ root, container });
  act(() => root.render(element));
  return container;
}

function parse(markup: string): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = markup;
  return container;
}

const screenMarkup = (settings: Settings | undefined): string =>
  renderToStaticMarkup(
    <SettingsScreen onHome={noop} settings={settings} onSettingsChange={noop} />,
  );

const dialogMarkup = (settings: Settings | undefined): string =>
  renderToStaticMarkup(
    <SettingsDialog
      settings={settings}
      saveFailed={false}
      onSettingsChange={noop}
      onClose={noop}
    />,
  );

/** The fieldsets whose legend is "Card back". */
function cardBackGroups(root: ParentNode): HTMLFieldSetElement[] {
  return Array.from(root.querySelectorAll('fieldset')).filter(
    (fieldset) => fieldset.querySelector(':scope > legend')?.textContent === 'Card back',
  );
}

function cardBackGroup(root: ParentNode): HTMLFieldSetElement {
  const groups = cardBackGroups(root);
  expect(groups).toHaveLength(1);
  return groups[0] as HTMLFieldSetElement;
}

const radios = (root: ParentNode): HTMLInputElement[] =>
  Array.from(root.querySelectorAll<HTMLInputElement>('input[type="radio"][name="card-back"]'));

function radio(root: ParentNode, value: string): HTMLInputElement {
  const el = root.querySelector<HTMLInputElement>(
    `input[type="radio"][name="card-back"][value="${value}"]`,
  );
  if (el === null) throw new Error(`No card-back radio ${value}`);
  return el;
}

/** The label's text without its aria-hidden content. */
function visibleName(label: Element): string {
  const copy = label.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return (copy.textContent ?? '').trim();
}

/** Face-down cards outside the Settings swatches (A-5). */
const faceDownCards = (root: ParentNode): SVGElement[] =>
  Array.from(root.querySelectorAll<SVGElement>('svg[data-card="back"]')).filter(
    (svg) => svg.closest('.card-back-swatch') === null,
  );

const swatchSvgs = (root: ParentNode): SVGElement[] =>
  Array.from(root.querySelectorAll<SVGElement>('.card-back-swatch svg[data-card="back"]'));

const tableBackMarkup = (back: CardBackSetting): string => {
  const markup = renderToStaticMarkup(
    <CardBackContext.Provider value={back}>
      <TableView table={PREFLOP} onAct={noop} onLeave={noop} />
    </CardBackContext.Provider>,
  );
  const svg = /<svg[^>]*data-card="back"[^>]*>.*?<\/svg>/s.exec(markup)?.[0];
  if (svg === undefined) throw new Error('No face-down card on the table');
  return svg;
};

/** `<CardBack size="small" back={back} />` as the DOM serialises it. */
const smallBackMarkup = (back: CardBackSetting): string =>
  (parse(renderToStaticMarkup(<CardBack size="small" back={back} />)).firstElementChild as Element)
    .outerHTML;

/** Settings held in state, the Settings content beside one table per scenario (SPEC-05). */
function Harness({ initial }: { initial: Settings }): React.JSX.Element {
  const [settings, setSettings] = useState(initial);
  return (
    <>
      <SettingsContent settings={settings} onSettingsChange={setSettings} />
      <CardBackContext.Provider value={cardBackOf(settings)}>
        {STATES.map(([name, state]) => (
          <div key={name} data-state={name}>
            <TableView table={state} onAct={noop} onLeave={noop} />
          </div>
        ))}
      </CardBackContext.Provider>
    </>
  );
}

describe('card back picker', () => {
  it('the Card back group has four named swatches in order with one checked', () => {
    for (const render of [screenMarkup, dialogMarkup]) {
      for (const cardBack of CARD_BACKS) {
        const root = parse(render({ ...S, cardBack }));
        const group = cardBackGroup(root);
        const all = radios(group);
        expect(radios(root)).toHaveLength(4);
        expect(all.map((input) => input.value)).toEqual([...CARD_BACKS]);
        expect(all.map((input) => visibleName(input.closest('label') as Element))).toEqual(NAMES);
        const checked = all.filter((input) => input.checked);
        expect(checked).toHaveLength(1);
        expect(checked[0]?.value).toBe(cardBack);
        for (const input of all) {
          const swatches = (input.closest('label') as Element).querySelectorAll(
            '.card-back-swatch',
          );
          expect(swatches).toHaveLength(1);
          expect(swatches[0]?.getAttribute('aria-hidden')).toBe('true');
        }
      }
    }
  });

  it("each swatch is drawn with the table's art for its back", () => {
    const markup = screenMarkup(S);
    const swatches = markup.match(
      /<span class="card-back-swatch" aria-hidden="true">(<svg.*?<\/svg>)<\/span>/gs,
    );
    expect(swatches).toHaveLength(4);
    CARD_BACKS.forEach((back, i) => {
      const svg = /<svg.*<\/svg>/s.exec(swatches?.[i] ?? '')?.[0];
      expect(svg).toBe(tableBackMarkup(back));
      expect(svg).toContain(`data-back="${back}"`);
    });
  });

  it('Blue is checked on a fresh install and while settings load', () => {
    for (const render of [screenMarkup, dialogMarkup]) {
      const fresh = radios(cardBackGroup(parse(render(DEFAULT_SETTINGS))));
      expect(fresh.filter((input) => input.checked).map((input) => input.value)).toEqual(['blue']);
      expect(fresh.every((input) => !input.disabled)).toBe(true);

      const loading = radios(cardBackGroup(parse(render(undefined))));
      expect(loading.filter((input) => input.checked).map((input) => input.value)).toEqual([
        'blue',
      ]);
      expect(loading.every((input) => input.disabled)).toBe(true);
    }
  });

  it('selecting a swatch hands over the new record at once', () => {
    const spy = vi.fn<(s: Settings) => void>();
    const loaded = mount(
      <SettingsScreen onHome={noop} settings={{ ...S, cardBack: 'blue' }} onSettingsChange={spy} />,
    );
    act(() => radio(loaded, 'red').click());
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith({ ...S, cardBack: 'red' });

    const spy2 = vi.fn<(s: Settings) => void>();
    const loading = mount(
      <SettingsScreen onHome={noop} settings={undefined} onSettingsChange={spy2} />,
    );
    for (const value of CARD_BACKS) {
      const el = radio(loading, value);
      act(() => el.click());
      act(() => {
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
    }
    expect(spy2).not.toHaveBeenCalled();
  });

  it('every face-down card follows each back chosen in Settings', () => {
    const root = mount(<Harness initial={{ ...S, cardBack: 'red' }} />);
    for (const back of CARD_BACKS) {
      act(() => radio(root, back).click());
      expect(radio(root, back).checked).toBe(true);
      const expected = smallBackMarkup(back);
      for (const [name] of STATES) {
        const table = root.querySelector(`[data-state="${name}"]`) as Element;
        const cards = faceDownCards(table);
        expect(cards.length, `${name} ${back}`).toBeGreaterThan(0);
        for (const svg of cards) {
          expect(svg.getAttribute('data-back'), `${name} ${back}`).toBe(back);
          expect(svg.outerHTML, `${name} ${back}`).toBe(expected);
        }
      }
      expect(faceDownCards(root).every((svg) => svg.getAttribute('data-back') === back)).toBe(true);
    }
  });

  it('face-down cards keep their name for every back', () => {
    const root = mount(<Harness initial={{ ...S, cardBack: 'red' }} />);
    for (const back of CARD_BACKS) {
      act(() => radio(root, back).click());
      const cards = faceDownCards(root);
      expect(cards.length).toBeGreaterThan(0);
      for (const svg of cards) {
        expect(svg.getAttribute('role')).toBe('img');
        expect(svg.getAttribute('aria-label')).toBe('Face-down card');
        expect(svg.closest('[aria-hidden="true"]')).toBeNull();
      }
      const swatches = swatchSvgs(root);
      expect(swatches).toHaveLength(4);
      for (const svg of swatches) expect(svg.closest('[aria-hidden="true"]')).not.toBeNull();
    }
  });
});
