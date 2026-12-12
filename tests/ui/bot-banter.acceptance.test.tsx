// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { decideStyle } from '../../src/bots/decide';
import { botRandom } from '../../src/engine/bot-random';
import { replayCodeFromWords } from '../../src/engine/deck';
import type { ActionRecord, HandState } from '../../src/engine/hand';
import {
  applyBotDecision,
  applyUserAction,
  botTurn,
  configForLineUp,
  dealHand,
  DEFAULT_SESSION_CONFIG,
  nextHand,
  nextStep,
  rebuy,
  seatSession,
  type TableState,
} from '../../src/table/session';
import { DEFAULT_SETTINGS, type Settings } from '../../src/table/settings';
import { SettingsDialog } from '../../src/ui/settings/SettingsDialog';
import { SettingsScreen, withBotBanter } from '../../src/ui/settings/SettingsScreen';
import { useBanter, type SeatBubble } from '../../src/ui/table/useBanter';
import { checkOrCall } from '../support/session-play';

// TASK-12.8: the Bot banter toggle in Settings, and banter off at the table (no bubble, same bot actions).

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = (): void => undefined;
const occurrences = (text: string, part: string): number => text.split(part).length - 1;
const LABEL = 'Bot banter</label>';
const TOGGLE_ON = '<label class="settings-toggle"><input type="checkbox" checked=""/>' + LABEL;

const roots: { root: Root; container: HTMLElement }[] = [];

function mountRoot(): Root {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  roots.push({ root, container });
  return root;
}

afterEach(() => {
  for (const { root, container } of roots.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
  vi.useRealTimers();
});

describe('Bot banter in Settings', () => {
  it('Display offers Bot banter, on by default, on the screen and in the overlay', () => {
    expect(DEFAULT_SETTINGS.botBanter).toBe(true);
    const render = (settings?: Settings): string =>
      renderToString(
        <SettingsScreen
          onHome={noop}
          version="1.2.0"
          settings={settings}
          onSettingsChange={noop}
        />,
      );

    const on = render(DEFAULT_SETTINGS);
    expect(occurrences(on, TOGGLE_ON)).toBe(1);
    expect(occurrences(on, 'Bot banter')).toBe(1);
    const at = on.indexOf(TOGGLE_ON);
    expect(at).toBeGreaterThan(on.indexOf('<h2 id="settings-display">Display</h2>'));
    expect(at).toBeGreaterThan(on.indexOf('Show opponent styles at the table</label>'));
    expect(at).toBeLessThan(on.indexOf('<h2 id="settings-data">'));

    const off = render({ ...DEFAULT_SETTINGS, botBanter: false });
    expect(occurrences(off, '<input type="checkbox"/>' + LABEL)).toBe(1);

    const loading = render(undefined);
    expect(occurrences(loading, '<input type="checkbox" disabled="" checked=""/>' + LABEL)).toBe(1);

    const dialog = renderToString(
      <SettingsDialog
        settings={DEFAULT_SETTINGS}
        saveFailed={false}
        onSettingsChange={noop}
        onClose={noop}
      />,
    );
    expect(occurrences(dialog, TOGGLE_ON)).toBe(1);
    const inDialog = dialog.indexOf(TOGGLE_ON);
    expect(inDialog).toBeGreaterThan(dialog.indexOf('<h3 id="settings-display">'));
    expect(inDialog).toBeLessThan(dialog.indexOf('<h3 id="settings-data">'));
  });

  it('toggling Bot banter sends the whole record with only botBanter changed and nothing while loading', () => {
    const S: Settings = {
      defaultSpeed: 'realistic',
      autoOpenReview: false,
      showOpponentStyles: false,
      fourColourDeck: true,
      botBanter: true,
      cardBack: 'blue',
    };
    expect(withBotBanter(undefined, false)).toBeUndefined();
    expect(withBotBanter(undefined, true)).toBeUndefined();
    expect(withBotBanter(S, false)).toEqual({ ...S, botBanter: false });

    const spy = vi.fn<(s: Settings) => void>();
    const root = mountRoot();
    const show = (settings: Settings | undefined): void =>
      act(() =>
        root.render(<SettingsScreen onHome={noop} settings={settings} onSettingsChange={spy} />),
      );
    const toggle = (): HTMLInputElement => {
      const label = [...document.querySelectorAll('label')].find(
        (l) => l.textContent === 'Bot banter',
      );
      const input = label?.querySelector<HTMLInputElement>('input[type="checkbox"]');
      if (input == null) throw new Error('No Bot banter checkbox');
      return input;
    };

    show(S);
    act(() => toggle().click());
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenLastCalledWith({ ...S, botBanter: false });
    show({ ...S, botBanter: false });
    act(() => toggle().click());
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenLastCalledWith({ ...S, botBanter: true });

    show(undefined);
    const loading = toggle();
    act(() => loading.click());
    act(() => {
      loading.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(spy).toHaveBeenCalledTimes(2);
  });
});

/** Renders useBanter with the real banter generator and records what it returns. */
function Probe({
  table,
  enabled,
  onBubbles,
}: {
  readonly table: TableState;
  readonly enabled: boolean;
  readonly onBubbles: (bubbles: readonly SeatBubble[]) => void;
}): null {
  onBubbles(useBanter(table, undefined, false, enabled));
  return null;
}

interface BanterRun {
  /** The final state's actions of every hand. */
  readonly actions: (readonly ActionRecord[])[];
  /** What the hook returned at every render. */
  readonly returned: (readonly SeatBubble[])[];
}

const codeOf = (i: number) => replayCodeFromWords([0xb0ff, 4, 2, i]);

/** 1,000 seeded hands of a 6-max Mixed session, the probe rendered at each hand's deal and final state. */
function mixedRun(enabled: boolean): BanterRun {
  const container = document.createElement('div');
  const root = createRoot(container);
  const returned: (readonly SeatBubble[])[] = [];
  const show = (table: TableState): void =>
    act(() =>
      root.render(<Probe table={table} enabled={enabled} onBubbles={(b) => returned.push(b)} />),
    );
  const actions: (readonly ActionRecord[])[] = [];
  let next = seatSession(configForLineUp(DEFAULT_SESSION_CONFIG, 6, 'Mixed'));
  for (let i = 0; i < 1000; i++) {
    if (nextStep(next) === 'rebuy') next = rebuy(next);
    let t = dealHand(next, codeOf(i));
    show(t);
    for (;;) {
      const step = nextStep(t);
      if (step === 'done') break;
      if (step === 'bot') {
        const turn = botTurn(t);
        t = applyBotDecision(t, turn, decideStyle(turn.view, turn.style, botRandom(turn.seed)));
      } else {
        t = applyUserAction(t, checkOrCall(t.hand as HandState));
      }
    }
    show(t);
    actions.push((t.hand as HandState).actions);
    next = nextHand(t);
  }
  act(() => root.unmount());
  return { actions, returned };
}

describe('Bot banter off at the table', () => {
  let on: BanterRun;
  let off: BanterRun;
  // Each run plays its own session. Fake timers: a shown bubble's timer never runs out during the session.
  beforeAll(() => {
    vi.useFakeTimers();
    on = mixedRun(true);
    off = mixedRun(false);
    vi.useRealTimers();
  }, 60_000);

  it('with Bot banter off a 1,000-hand seeded 6-max Mixed session shows zero speech bubbles', () => {
    expect(off.returned.length).toBeGreaterThanOrEqual(2000);
    for (const bubbles of off.returned) expect(bubbles).toEqual([]);
    const keys = new Set(on.returned.flatMap((bubbles) => bubbles.map((b) => b.key)));
    expect(keys.size).toBeGreaterThanOrEqual(50);
  });

  it('the same seed with Bot banter on and off gives identical bot actions in every hand', () => {
    expect(on.returned.some((bubbles) => bubbles.length > 0)).toBe(true);
    expect(on.actions).toHaveLength(1000);
    expect(on.actions).toEqual(off.actions);
  });
});
