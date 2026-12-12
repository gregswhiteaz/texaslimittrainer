// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../../src/table/settings';
import { SettingsDialog } from '../../src/ui/settings/SettingsDialog';
import { SettingsScreen, withAutoOpenReview } from '../../src/ui/settings/SettingsScreen';

// TASK-12.6 (SPEC-01, SPEC-02): the Play section's auto-open toggle.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = (): void => undefined;
const occurrences = (text: string, part: string): number => text.split(part).length - 1;
const LABEL = 'Open the hand review panel after every hand</label>';
const TOGGLE_ON = '<label class="settings-toggle"><input type="checkbox" checked=""/>' + LABEL;
const SELECTOR = 'section[aria-labelledby="settings-play"] input[type="checkbox"]';

/** The markup between the Play heading and the Display heading. */
function playSection(html: string, level: 2 | 3): string {
  const start = html.indexOf(`<h${level} id="settings-play">`);
  const end = html.indexOf(`<h${level} id="settings-display">`);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end);
}

const S: Settings = {
  defaultSpeed: 'realistic',
  autoOpenReview: true,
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

function mount(settings: Settings | undefined, spy: (s: Settings) => void): HTMLInputElement {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  roots.push({ root, container });
  act(() => {
    root.render(<SettingsScreen onHome={noop} settings={settings} onSettingsChange={spy} />);
  });
  const el = container.querySelector<HTMLInputElement>(SELECTOR);
  if (el === null) throw new Error(`No ${SELECTOR}`);
  return el;
}

describe('Open the hand review panel after every hand', () => {
  it('the Play section offers the auto-open toggle, on by default, on the screen and in the overlay', () => {
    expect(DEFAULT_SETTINGS.autoOpenReview).toBe(true);
    const render = (settings?: Settings): string =>
      renderToString(<SettingsScreen onHome={noop} settings={settings} onSettingsChange={noop} />);

    const on = render(DEFAULT_SETTINGS);
    const play = playSection(on, 2);
    expect(occurrences(play, TOGGLE_ON)).toBe(1);
    expect(occurrences(on, LABEL)).toBe(1);
    expect(play.indexOf(TOGGLE_ON)).toBeGreaterThan(play.indexOf('</fieldset>'));
    expect(play.indexOf('</fieldset>')).toBeGreaterThan(-1);

    const off = playSection(render({ ...DEFAULT_SETTINGS, autoOpenReview: false }), 2);
    expect(
      occurrences(off, '<label class="settings-toggle"><input type="checkbox"/>' + LABEL),
    ).toBe(1);
    expect(off).not.toContain('checked=""/>' + LABEL);

    const loading = playSection(render(undefined), 2);
    expect(
      occurrences(
        loading,
        '<label class="settings-toggle"><input type="checkbox" disabled="" checked=""/>' + LABEL,
      ),
    ).toBe(1);

    const overlay = renderToString(
      <SettingsDialog
        settings={DEFAULT_SETTINGS}
        saveFailed={false}
        onSettingsChange={noop}
        onClose={noop}
      />,
    );
    const overlayPlay = playSection(overlay, 3);
    expect(occurrences(overlayPlay, TOGGLE_ON)).toBe(1);
    expect(overlayPlay.indexOf(TOGGLE_ON)).toBeGreaterThan(overlayPlay.indexOf('</fieldset>'));
  });

  it('toggling auto-open sends the whole record with only autoOpenReview changed and nothing while loading', () => {
    const spy = vi.fn<(s: Settings) => void>();
    const on = mount(S, spy);
    act(() => on.click());
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenLastCalledWith({ ...S, autoOpenReview: false });

    const spyOff = vi.fn<(s: Settings) => void>();
    const off = mount({ ...S, autoOpenReview: false }, spyOff);
    act(() => off.click());
    expect(spyOff).toHaveBeenCalledTimes(1);
    expect(spyOff).toHaveBeenLastCalledWith({ ...S, autoOpenReview: true });

    const spyLoading = vi.fn<(s: Settings) => void>();
    const el = mount(undefined, spyLoading);
    expect(el.disabled).toBe(true);
    act(() => el.click());
    act(() => {
      el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(spyLoading).not.toHaveBeenCalled();

    expect(withAutoOpenReview(undefined, false)).toBeUndefined();
    expect(withAutoOpenReview(S, false)).toEqual({ ...S, autoOpenReview: false });
  });
});
