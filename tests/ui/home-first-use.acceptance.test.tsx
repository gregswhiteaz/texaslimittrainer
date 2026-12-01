import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { homeSnapshot } from '../../src/table/home-snapshot';
import type { SessionReport } from '../../src/table/session-report';
import { FIRST_USE_MESSAGE, HomeScreen, type HomeScreenProps } from '../../src/ui/home/HomeScreen';

// TASK-2.17 SPEC-01: the first-use message on the rendered Home.

const MESSAGE = 'No sessions yet — start a new game to begin training.';
const PARAGRAPH = `<p class="home-first-use">${MESSAGE}</p>`;

const LATEST: SessionReport = {
  sessionId: '1'.repeat(32),
  startedAt: '2026-11-21T08:00:00.000Z',
  endedAt: '2026-11-21T10:00:00.000Z',
  gameType: 'cash',
  players: 6,
  stake: { smallBet: 4, bigBet: 8 },
  handsPlayed: 214,
  cash: { buyIn: 160, rebuys: 0, finalStack: 206, result: 46, bbPer100: 2.7 },
  errors: { major: 13, minor: 20 },
  leakCounts: [
    { category: 'flop-facing-a-bet-call', decisions: 10, errors: 4, major: 1 },
    { category: 'turn-facing-a-bet-call', decisions: 12, errors: 7, major: 5 },
  ],
  hints: { hinted: 3, decisions: 400 },
};

/** Markup text with React's text separators removed. */
const text = (html: string): string => html.replace(/<!-- -->/g, '');
const noop = (): void => undefined;
const render = (props: Partial<HomeScreenProps>): string =>
  text(renderToString(<HomeScreen onNewGame={noop} {...props} />));
const nav = (html: string): string => /<nav[^>]*>.*?<\/nav>/s.exec(html)?.[0] ?? '';
const body = (html: string): string => /<div class="home-body">.*<\/div>/s.exec(html)?.[0] ?? '';
const titles = (html: string): string[] =>
  [...nav(html).matchAll(/<span class="menu-title">(.*?)<\/span>/g)].map(([, title = '']) => title);
const count = (html: string, needle: string): number => html.split(needle).length - 1;

describe('Home first-use message acceptance (TASK-2.17)', () => {
  it('home shows the first-use message only when no session has ended', () => {
    expect(FIRST_USE_MESSAGE).toBe(MESSAGE);

    const base = { paused: null, onStatistics: noop, onSettings: noop };
    const html = render({ ...base, lastSession: null, firstUse: true });
    expect(count(html, PARAGRAPH)).toBe(1);
    expect(count(html, 'home-first-use')).toBe(1);
    expect(body(html)).toContain(PARAGRAPH);
    expect(body(html).indexOf(PARAGRAPH)).toBeGreaterThan(body(html).indexOf('</nav>'));
    expect(html).not.toContain('home-snapshot');
    expect(html).not.toContain('Last session');
    expect(nav(html)).toBe(nav(render(base)));
    expect(count(html, '<button')).toBe(count(render(base), '<button'));
    expect(titles(html)).toEqual(['New game', 'Statistics', 'Settings']);

    const summary = 'Cash · 6 players · $4/$8 · 132 hands · paused';
    const paused = render({
      ...base,
      paused: { summary },
      onResume: noop,
      lastSession: null,
      firstUse: true,
    });
    expect(count(paused, PARAGRAPH)).toBe(1);
    expect(titles(paused)).toEqual(['New game', 'Resume session', 'Statistics', 'Settings']);

    const both = render({
      ...base,
      lastSession: homeSnapshot(LATEST),
      onOpenReport: noop,
      firstUse: true,
    });
    expect(both).toContain('<section class="home-snapshot"');
    expect(both).not.toContain('home-first-use');
    expect(both).not.toContain('No sessions yet');

    const combos: Partial<HomeScreenProps>[] = [
      {},
      { paused: null },
      { paused: { summary }, onResume: noop },
      { onStatistics: noop, onSettings: noop },
      { paused: { summary }, onResume: noop, onStatistics: noop, onSettings: noop },
    ];
    for (const props of combos) {
      for (const lastSession of [undefined, null]) {
        const without = render({ ...props, lastSession, onOpenReport: noop });
        for (const firstUse of [undefined, false]) {
          const html = render({ ...props, lastSession, onOpenReport: noop, firstUse });
          expect(html).toBe(without);
          expect(html).not.toContain('No sessions yet');
        }
      }
    }
  });
});
