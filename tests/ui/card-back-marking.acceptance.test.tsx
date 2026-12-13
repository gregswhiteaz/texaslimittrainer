// @vitest-environment happy-dom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CARD_BACKS, DEFAULT_SETTINGS, type Settings } from '../../src/table/settings';
import { SettingsDialog } from '../../src/ui/settings/SettingsDialog';
import { SettingsContent, SettingsScreen } from '../../src/ui/settings/SettingsScreen';

// TASK-14.4 (SPEC-01, SPEC-02): the chosen Card back swatch carries a check mark badge, and the badge adds no
// name, text or Tab stop.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = (): void => undefined;
const S: Settings = { ...DEFAULT_SETTINGS, defaultSpeed: 'realistic', fourColourDeck: true };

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

/** The single fieldset whose legend is "Card back", parsed from `markup` or found in `root`. */
function cardBackGroup(source: string | ParentNode): HTMLFieldSetElement {
  let root = source;
  if (typeof root === 'string') {
    const container = document.createElement('div');
    container.innerHTML = root;
    root = container;
  }
  const groups = Array.from(root.querySelectorAll('fieldset')).filter(
    (fieldset) => fieldset.querySelector(':scope > legend')?.textContent === 'Card back',
  );
  expect(groups).toHaveLength(1);
  return groups[0] as HTMLFieldSetElement;
}

const radios = (group: ParentNode): HTMLInputElement[] =>
  Array.from(group.querySelectorAll<HTMLInputElement>('input[type="radio"][name="card-back"]'));

/** Exactly one check mark in the group, in the preview right after the checked radio `expected`; every swatch
 *  span is unchanged (aria-hidden, one svg of its own back). */
function expectMarked(group: Element, expected: string): void {
  const all = radios(group);
  expect(all.filter((input) => input.checked).map((input) => input.value)).toEqual([expected]);
  const checks = group.querySelectorAll('.card-back-check');
  expect(checks).toHaveLength(1);
  const preview = all.find((input) => input.value === expected)?.nextElementSibling;
  expect(preview?.classList.contains('card-back-preview')).toBe(true);
  expect(checks[0]?.parentElement).toBe(preview);
  for (const input of all) {
    const swatch = input.nextElementSibling?.querySelector(':scope > .card-back-swatch');
    expect(swatch?.getAttribute('aria-hidden')).toBe('true');
    expect(swatch?.children).toHaveLength(1);
    expect(swatch?.firstElementChild?.tagName.toLowerCase()).toBe('svg');
    expect(swatch?.firstElementChild?.getAttribute('data-back')).toBe(input.value);
  }
}

function Harness(): React.JSX.Element {
  const [settings, setSettings] = useState<Settings>({ ...S, cardBack: 'blue' });
  return <SettingsContent settings={settings} onSettingsChange={setSettings} />;
}

describe('card back marking', () => {
  it('only the selected swatch has a check mark', () => {
    for (const render of [screenMarkup, dialogMarkup]) {
      for (const cardBack of CARD_BACKS)
        expectMarked(cardBackGroup(render({ ...S, cardBack })), cardBack);
      expectMarked(cardBackGroup(render(undefined)), 'blue');
    }

    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    act(() => root.render(<Harness />));
    const group = cardBackGroup(container);
    expectMarked(group, 'blue');
    for (const back of ['green', ...CARD_BACKS]) {
      act(() =>
        radios(group)
          .find((input) => input.value === back)
          ?.click(),
      );
      expectMarked(group, back);
    }
    act(() => root.unmount());
    container.remove();
  });

  it('the check mark adds no name, text or Tab stop', () => {
    const group = cardBackGroup(screenMarkup({ ...S, cardBack: 'green' }));
    const check = group.querySelector('.card-back-check');
    const svg = check?.querySelector('svg');
    if (check === null || svg === null || svg === undefined) throw new Error('No check mark');
    expect(check.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
    expect(check.textContent).toBe('');
    for (const el of [check, svg, check.parentElement as Element]) {
      for (const attr of ['tabindex', 'role', 'aria-label', 'data-card']) {
        expect(el.hasAttribute(attr), attr).toBe(false);
      }
    }
    expect(group.querySelectorAll('input')).toHaveLength(4);
    expect(group.querySelectorAll('[tabindex]')).toHaveLength(0);
    const names = Array.from(group.querySelectorAll('label')).map((label) => {
      const copy = label.cloneNode(true) as Element;
      for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
      return (copy.textContent ?? '').trim();
    });
    expect(names).toEqual(['Logo', 'Blue', 'Green', 'Red']);
  });
});
