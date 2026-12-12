// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { Settings } from '../../src/table/settings';
import { SettingsScreen } from '../../src/ui/settings/SettingsScreen';

// TASK-12.5 (SPEC-08, D-3): real change events on the Settings controls, rendered in happy-dom.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = (): void => undefined;
const S: Settings = {
  defaultSpeed: 'rapid',
  autoOpenReview: false,
  showOpponentStyles: false,
  fourColourDeck: true,
  botBanter: false,
  cardBack: 'blue',
};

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

function input(container: HTMLElement, selector: string): HTMLInputElement {
  const el = container.querySelector<HTMLInputElement>(selector);
  if (el === null) throw new Error(`No ${selector}`);
  return el;
}

it('Settings controls call the handler with the merged record and not while settings load', () => {
  const spy = vi.fn<(s: Settings) => void>();
  const loaded = mount(S, spy);
  act(() => input(loaded, 'input[type="radio"][value="realistic"]').click());
  expect(spy).toHaveBeenCalledTimes(1);
  expect(spy).toHaveBeenLastCalledWith({ ...S, defaultSpeed: 'realistic' });
  act(() =>
    input(loaded, 'section[aria-labelledby="settings-display"] input[type="checkbox"]').click(),
  );
  expect(spy).toHaveBeenCalledTimes(2);
  expect(spy).toHaveBeenLastCalledWith({ ...S, showOpponentStyles: true });

  const spy2 = vi.fn<(s: Settings) => void>();
  const loading = mount(undefined, spy2);
  for (const selector of [
    'input[type="radio"][value="realistic"]',
    'section[aria-labelledby="settings-display"] input[type="checkbox"]',
  ]) {
    const el = input(loading, selector);
    act(() => el.click());
    act(() => {
      el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
  }
  expect(spy2).not.toHaveBeenCalled();
});
