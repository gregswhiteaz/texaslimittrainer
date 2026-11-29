import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { homeSnapshot } from '../../src/table/home-snapshot';
import type { SessionReport } from '../../src/table/session-report';
import { HomeScreen, type HomeScreenProps } from '../../src/ui/home/HomeScreen';

// TASK-2.16 SPEC-02, SPEC-08: the "Last session" panel on the rendered Home.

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
const OLDER: SessionReport = {
  sessionId: 'f'.repeat(32),
  startedAt: '2026-11-20T09:00:00.000Z',
  endedAt: '2026-11-20T10:00:00.000Z',
  gameType: 'cash',
  players: 9,
  stake: { smallBet: 10, bigBet: 20 },
  handsPlayed: 50,
  cash: { buyIn: 400, rebuys: 0, finalStack: 350, result: -50, bbPer100: -5 },
  errors: { major: 2, minor: 1 },
  leakCounts: [],
  hints: { hinted: 0, decisions: 120 },
};
const SNG: SessionReport = {
  sessionId: '3'.repeat(32),
  startedAt: '2026-11-22T08:00:00.000Z',
  endedAt: '2026-11-22T09:00:00.000Z',
  gameType: 'sit-and-go',
  players: 6,
  stake: { smallBet: 20, bigBet: 40 },
  handsPlayed: 47,
  cash: null,
  errors: { major: 3, minor: 0 },
  leakCounts: [],
  hints: { hinted: 0, decisions: 90 },
};
/** LATEST as stored before TASK-10.4: no errors, leakCounts or hints. */
const OLD_FORMAT: SessionReport = {
  sessionId: LATEST.sessionId,
  startedAt: LATEST.startedAt,
  endedAt: LATEST.endedAt,
  gameType: LATEST.gameType,
  players: LATEST.players,
  stake: LATEST.stake,
  handsPlayed: LATEST.handsPlayed,
  cash: LATEST.cash,
};

/** Markup text with React's text separators removed. */
const text = (html: string): string => html.replace(/<!-- -->/g, '');
const strip = (html: string): string => html.replace(/<[^>]*>/g, '');
const noop = (): void => undefined;

const render = (props: Partial<HomeScreenProps>): string =>
  text(renderToString(<HomeScreen onNewGame={noop} {...props} />));

const nav = (html: string): string => /<nav[^>]*>.*?<\/nav>/s.exec(html)?.[0] ?? '';
const section = (html: string): string =>
  /<section class="home-snapshot"[^>]*>.*?<\/section>/s.exec(html)?.[0] ?? '';
const tiles = (html: string): string[][] =>
  [...section(html).matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g)].map(([, dt = '', dd = '']) => [
    dt,
    dd,
  ]);
const leak = (html: string): string | null => {
  const match = /<p class="snapshot-leak">(.*?)<\/p>/s.exec(section(html));
  return match ? strip(match[1] ?? '') : null;
};

describe('Home last session snapshot acceptance (TASK-2.16)', () => {
  it('home shows the last session snapshot only when a stored report is given', () => {
    const base = { paused: null, onStatistics: noop, onSettings: noop };
    const html = render({ ...base, lastSession: homeSnapshot(LATEST), onOpenReport: noop });

    expect(html.match(/<section[^>]*>/g)).toEqual([
      '<section class="home-snapshot" aria-labelledby="home-snapshot-title">',
    ]);
    expect(html.indexOf('<section')).toBeGreaterThan(html.indexOf('</nav>'));
    expect(section(html)).toContain('<h2 id="home-snapshot-title">Last session</h2>');
    expect(section(html)).toContain('<p class="snapshot-line">Cash · 6 players · $4/$8</p>');
    expect(tiles(html)).toEqual([
      ['Hands', '214'],
      ['BB/100', '+2.7'],
      ['Major errors /100', '6.1'],
    ]);
    expect(leak(html)).toBe('Top leak: Calling too often on the turn');
    expect(section(html).match(/<button[^>]*>.*?<\/button>/gs)).toEqual([
      '<button type="button" class="snapshot-open">Open session report</button>',
    ]);
    expect(nav(html)).toBe(nav(render(base)));

    expect(leak(render({ ...base, lastSession: homeSnapshot(OLDER) }))).toBe('Top leak: none');

    const sng = render({ ...base, lastSession: homeSnapshot(SNG) });
    expect(section(sng)).toContain('<p class="snapshot-line">Sit-and-go · 6 players</p>');
    expect(tiles(sng)).toEqual([
      ['Hands', '47'],
      ['Major errors /100', '6.4'],
    ]);

    const old = render({ ...base, lastSession: homeSnapshot(OLD_FORMAT) });
    expect(tiles(old).map(([label]) => label)).toEqual(['Hands', 'BB/100']);
    expect(old).not.toContain('snapshot-leak');

    for (const lastSession of [undefined, null]) {
      const none = render({ ...base, lastSession });
      expect(none).not.toContain('home-snapshot');
      expect(none).not.toContain('Last session');
      expect(none).toBe(render(base));
    }
  });

  it('home without a stored report shows no snapshot and the same menu', () => {
    const summary = 'Cash · 6 players · $4/$8 · 132 hands · paused';
    const combos: Partial<HomeScreenProps>[] = [
      {},
      { paused: null },
      { paused: { summary }, onResume: noop },
      { onStatistics: noop, onSettings: noop },
      { paused: { summary }, onResume: noop, onStatistics: noop, onSettings: noop },
    ];
    for (const props of combos) {
      for (const lastSession of [undefined, null]) {
        const html = render({ ...props, lastSession, onOpenReport: noop });
        expect(html).not.toContain('home-snapshot');
        expect(nav(html)).toBe(nav(render(props)));
        expect(html).toBe(render(props));
      }
    }

    const bare = render({});
    expect(bare.match(/<button[\s>]/g)).toHaveLength(1);
    const full = render(combos[4] as Partial<HomeScreenProps>);
    const titles = [...nav(full).matchAll(/<span class="menu-title">(.*?)<\/span>/g)].map(
      ([, title]) => title,
    );
    expect(titles).toEqual(['New game', 'Resume session', 'Statistics', 'Settings']);
  });
});
