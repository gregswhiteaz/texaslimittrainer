// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { legalActions, type HandState } from '../../src/engine/hand';
import { BANTER_EVENT_KINDS, BANTER_LINES, type BanterWords } from '../../src/table/banter';
import {
  applyUserAction,
  BOT_STYLES,
  dealHand,
  nextHand,
  NEXT_HAND_DELAY_MS,
  withSpeed,
  type Speed,
  type TableState,
} from '../../src/table/session';
import { tableView } from '../../src/table/table-view';
import { TableView } from '../../src/ui/table/Table';
import { useBanter, type SeatBubble } from '../../src/ui/table/useBanter';
import {
  FLOP_BET,
  SCENARIO_CODE,
  SIT_AND_GO_EMPTY_SEAT,
  userTurnAt,
  withFinalStacks,
} from '../support/table-scenarios';
import { copyPattern, TABLE_COPY } from './table-copy';

// TASK-4.2: the table's bubble layer (SSR) and the bubbles' timing (happy-dom, fake timers).

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = (): void => undefined;
const ALWAYS_SPEAK = (): BanterWords => () => () => 0;

/** The user (seat 5) raises Ben's (seat 2) flop bet. */
function userRaises(t: TableState): TableState {
  const raise = legalActions(t.hand as HandState).find((a) => a.type === 'raise');
  if (raise === undefined) throw new Error('No raise');
  return applyUserAction(t, raise);
}

function Probe({ table }: { readonly table: TableState }): React.JSX.Element {
  const bubbles = useBanter(table, ALWAYS_SPEAK);
  return <TableView table={table} bubbles={bubbles} onAct={noop} onLeave={noop} />;
}

const mounted: { root: Root; container: HTMLElement }[] = [];

function mount(): { show: (t: TableState) => void; container: HTMLElement } {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  // StrictMode doubles renders and effects, as in the app: a bubble's timer still starts once.
  const show = (t: TableState): void =>
    act(() =>
      root.render(
        <StrictMode>
          <Probe table={t} />
        </StrictMode>,
      ),
    );
  return { show, container };
}

const bubbleAt = (container: HTMLElement, seat: number) =>
  container.querySelector(`p.banter-bubble[data-banter-seat="${seat}"]`);

beforeEach(() => {
  vi.useFakeTimers();
  // Reduced motion: happy-dom's Web Animations reject when the table's chip motion is cancelled.
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: true,
    addEventListener: noop,
    removeEventListener: noop,
  } as unknown as MediaQueryList);
});

afterEach(() => {
  for (const { root, container } of mounted.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('banter bubbles', () => {
  it('a bubble stays 3 seconds at Realistic and 1.5 seconds at Rapid', () => {
    const cases: readonly [Speed, number][] = [
      ['realistic', 2900],
      ['rapid', 1400],
    ];
    for (const [speed, stays] of cases) {
      const before = withSpeed(FLOP_BET, speed);
      const after = withSpeed(userRaises(FLOP_BET), speed);
      const { show, container } = mount();
      show(before);
      expect(container.querySelector('.banter-bubble')).toBeNull();
      show(after);
      expect(bubbleAt(container, 2)).not.toBeNull();
      expect(container.querySelectorAll('.banter-bubble')).toHaveLength(1);
      act(() => vi.advanceTimersByTime(stays / 2));
      // Re-rendering the same state, or an equal copy, doesn't extend it.
      show(after);
      show({ ...after });
      act(() => vi.advanceTimersByTime(stays - stays / 2));
      expect(bubbleAt(container, 2), `${speed} at ${stays} ms`).not.toBeNull();
      act(() => vi.advanceTimersByTime(200));
      expect(bubbleAt(container, 2), `${speed} at ${stays + 200} ms`).toBeNull();
      // Rendering it again after it expired doesn't bring it back.
      show(after);
      show({ ...after });
      expect(container.querySelector('.banter-bubble')).toBeNull();
    }
  });

  it('a replacement bot that sits down speaks and no other bot does, in the table', () => {
    const before = withFinalStacks([160, 222, 0, 160, 160, 165]);
    const after = dealHand(nextHand(before), SCENARIO_CODE);
    const live = mount();
    live.show(before);
    // Ben's win bubble from the hand before has gone by the next deal (Rapid).
    act(() => vi.advanceTimersByTime(NEXT_HAND_DELAY_MS));
    live.show(after);
    const shown = live.container.querySelectorAll('.banter-bubble');
    expect(shown).toHaveLength(1);
    expect(shown[0]?.getAttribute('data-banter-seat')).toBe('3');
    expect(BANTER_LINES.TAG['sat-down']).toContain(shown[0]?.textContent);
    // A resumed session's first render has no sit-down.
    const resumed = mount();
    resumed.show(after);
    expect(resumed.container.querySelector('.banter-bubble')).toBeNull();
    // A replaced bot's bubble is dropped at once.
    const replaced = mount();
    replaced.show(before);
    expect(bubbleAt(replaced.container, 2)).not.toBeNull();
    const busted = withFinalStacks([160, 0, 160, 160, 160, 322], before);
    replaced.show(busted);
    replaced.show(nextHand(busted));
    expect(bubbleAt(replaced.container, 2)).toBeNull();
  });

  it('the table draws bubbles in their own layer at the seat and nothing without bubbles', () => {
    const plain = renderToString(<TableView table={FLOP_BET} onAct={noop} onLeave={noop} />);
    expect(
      renderToString(<TableView table={FLOP_BET} onAct={noop} onLeave={noop} bubbles={[]} />),
    ).toBe(plain);
    expect(plain).not.toContain('banter');

    const bubbles: SeatBubble[] = [
      { key: 'a', seat: 2, text: BANTER_LINES['Calling station'].raised[0] as string },
      { key: 'b', seat: 3, text: BANTER_LINES.Maniac.won[1] as string },
      { key: 'c', seat: 5, text: BANTER_LINES.TAG.won[0] as string },
    ];
    const container = document.createElement('div');
    container.innerHTML = renderToString(
      <TableView table={FLOP_BET} onAct={noop} onLeave={noop} bubbles={bubbles} />,
    );
    const layers = container.querySelectorAll('.table-ring > div.banter-layer');
    expect(layers).toHaveLength(1);
    const layer = layers[0] as HTMLElement;
    expect(layer.previousElementSibling?.matches('ul.table-seats')).toBe(true);
    const shown = [...layer.querySelectorAll<HTMLElement>('p.banter-bubble')];
    expect(shown).toHaveLength(2);
    const seats = tableView(FLOP_BET).seats;
    const ctx = { names: FLOP_BET.seats.map((s) => s.name), gameType: 'cash' as const };
    for (const [i, p] of shown.entries()) {
      const bubble = bubbles[i] as SeatBubble;
      const slot = seats.find((s) => s.seat === bubble.seat)?.slot;
      expect(p.getAttribute('data-banter-seat')).toBe(String(bubble.seat));
      expect(p.getAttribute('data-place')).toBe((slot?.top ?? 0) >= 25 ? 'above' : 'below');
      expect(p.style.left).toBe(`${slot?.left}%`);
      expect(p.style.top).toBe(`${slot?.top}%`);
      expect(p.textContent).toBe(bubble.text);
      for (const attr of ['role', 'aria-live', 'tabindex', 'data-seat']) {
        expect(p.hasAttribute(attr)).toBe(false);
      }
      expect(
        TABLE_COPY['banter-line'].some((t) => copyPattern(t, ctx).test(p.textContent ?? '')),
      ).toBe(true);
    }
    const approved = BOT_STYLES.flatMap((style) =>
      BANTER_EVENT_KINDS.flatMap((kind) => BANTER_LINES[style][kind]),
    );
    expect([...TABLE_COPY['banter-line']].sort()).toEqual([...approved].sort());

    // An empty sit-and-go seat gets no bubble.
    const empty = tableView(SIT_AND_GO_EMPTY_SEAT).seats.find((s) => s.empty === true);
    expect(empty?.seat).toBe(1);
    expect(
      renderToString(
        <TableView
          table={SIT_AND_GO_EMPTY_SEAT}
          onAct={noop}
          onLeave={noop}
          bubbles={[{ key: 'e', seat: 1, text: 'Hello.' }]}
        />,
      ),
    ).not.toContain('banter');

    // Top seats get their bubble below; the others above.
    for (const players of [2, 6]) {
      const t = userTurnAt(players);
      const bots = tableView(t).seats.filter((s) => !s.isUser);
      const html = document.createElement('div');
      html.innerHTML = renderToString(
        <TableView
          table={t}
          onAct={noop}
          onLeave={noop}
          bubbles={bots.map((s) => ({ key: String(s.seat), seat: s.seat, text: 'Hmm.' }))}
        />,
      );
      const places = bots.map((s) =>
        html.querySelector(`[data-banter-seat="${s.seat}"]`)?.getAttribute('data-place'),
      );
      expect(places).toEqual(bots.map((s) => ((s.slot?.top ?? 0) < 25 ? 'below' : 'above')));
      expect(places).toContain('below');
      if (players === 6) expect(places).toContain('above');
    }
  });
});
