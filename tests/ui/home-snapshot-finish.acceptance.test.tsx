import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { findLatestReport, homeSnapshot } from '../../src/table/home-snapshot';
import type { SessionReport } from '../../src/table/session-report';
import { HomeScreen } from '../../src/ui/home/HomeScreen';

// TASK-5.9 SPEC-01, SPEC-03: the rendered "Last session" panel shows a sit-and-go's finishing position.

const LEAK_COUNTS = [
  { category: 'flop-facing-a-bet-call', decisions: 10, errors: 4, major: 1 },
  { category: 'turn-facing-a-bet-call', decisions: 12, errors: 7, major: 5 },
] as const;
const SNG: SessionReport = {
  sessionId: '3'.repeat(32),
  startedAt: '2026-11-22T08:00:00.000Z',
  endedAt: '2026-11-22T09:00:00.000Z',
  gameType: 'sit-and-go',
  players: 6,
  stake: { smallBet: 20, bigBet: 40 },
  handsPlayed: 47,
  cash: null,
  finishingPosition: 3,
  errors: { major: 3, minor: 0 },
  leakCounts: LEAK_COUNTS,
  hints: { hinted: 0, decisions: 90 },
};
const CASH: SessionReport = {
  sessionId: '1'.repeat(32),
  startedAt: '2026-11-23T08:00:00.000Z',
  endedAt: '2026-11-23T10:00:00.000Z',
  gameType: 'cash',
  players: 6,
  stake: { smallBet: 4, bigBet: 8 },
  handsPlayed: 214,
  cash: { buyIn: 160, rebuys: 0, finalStack: 206, result: 46, bbPer100: 2.7 },
  errors: { major: 13, minor: 20 },
  leakCounts: LEAK_COUNTS,
  hints: { hinted: 3, decisions: 400 },
};

/** Markup text with React's text separators removed. */
const text = (html: string): string => html.replace(/<!-- -->/g, '');
const strip = (html: string): string => html.replace(/<[^>]*>/g, '');
const noop = (): void => undefined;

const render = (report: SessionReport): string =>
  text(
    renderToString(
      <HomeScreen
        onNewGame={noop}
        paused={null}
        onStatistics={noop}
        onSettings={noop}
        lastSession={homeSnapshot(report)}
        onOpenReport={noop}
      />,
    ),
  );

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

describe('Home snapshot finishing position acceptance (TASK-5.9)', () => {
  it("home snapshot shows a sit-and-go's finishing position instead of stake and bb/100", () => {
    const html = render(SNG);
    expect(section(html)).toContain('<p class="snapshot-line">Sit-and-go · 6 players</p>');
    expect(tiles(html)).toEqual([
      ['Hands', '47'],
      ['Result', '3rd of 6'],
      ['Major errors /100', '6.4'],
    ]);
    expect(section(html)).toContain('data-tile="finish"');
    expect(leak(html)).toBe('Top leak: Calling too often on the turn');
    expect(section(html).match(/<button[^>]*>.*?<\/button>/gs)).toEqual([
      '<button type="button" class="snapshot-open">Open session report</button>',
    ]);
    const panelText = strip(section(html));
    expect(panelText).not.toContain('BB/100');
    expect(panelText).not.toContain('$');
    expect(panelText).not.toMatch(/\d\/\d/);

    const winner = render({ ...SNG, players: 9, finishingPosition: 1 });
    expect(tiles(winner)[1]).toEqual(['Result', '1st of 9']);
    const headsUp = render({ ...SNG, players: 2, finishingPosition: 2 });
    expect(tiles(headsUp)[1]).toEqual(['Result', '2nd of 2']);
  });

  it('a later cash session shows its stake and bb/100 and no finishing position', () => {
    for (const values of [
      [SNG, CASH],
      [CASH, SNG],
    ]) {
      const { report } = findLatestReport(values);
      expect(report).toBe(CASH);
      const html = render(report as SessionReport);
      expect(section(html)).toContain('<p class="snapshot-line">Cash · 6 players · $4/$8</p>');
      expect(tiles(html)).toEqual([
        ['Hands', '214'],
        ['BB/100', '+2.7'],
        ['Major errors /100', '6.1'],
      ]);
      expect(section(html)).not.toContain('3rd of 6');
      expect(section(html)).not.toContain(' of 6');
      expect(section(html)).not.toContain('data-tile="finish"');
    }
  });
});
