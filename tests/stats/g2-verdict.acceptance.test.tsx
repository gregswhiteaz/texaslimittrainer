import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  ALL_TRENDS,
  BB100_GOAL,
  G2_CAPTION,
  GAME_TYPE_OPTIONS,
  GROUPING_OPTIONS,
  LINE_UP_OPTIONS,
  TABLE_SIZE_OPTIONS,
  filteredStatisticsView,
  g2Verdict,
  g2VerdictText,
  orderHands,
  trendHand,
  type G2Verdict,
  type StatisticsView,
  type TrendData,
  type TrendFilter,
} from '../../src/stats/trends';
import { parseHandRecord, type HandRecord } from '../../src/table/hand-record';
import { CASH_STAKES, type Stake } from '../../src/table/session';
import { bbPer100 } from '../../src/table/session-report';
import type { SessionRecord } from '../../src/table/session-record';
import { StatisticsScreen } from '../../src/ui/stats/StatisticsScreen';
import {
  cashPool,
  cloneRecords,
  cloneSitAndGo,
  shuffled,
  sitAndGoPool,
  statRecords,
  withGrades,
  type DecisionGrade,
  type StatSession,
} from '../support/stat-records';

// TASK-11.11: the G-2 verdict after 5,000 stored hands (AC#1–AC#6) at module and renderToString level.

vi.setConfig({ testTimeout: 60_000 });

const STAKE = CASH_STAKES.find((s) => s.bigBet === 8) as Stake;
// A few really played hands, cloned to the counts each test needs.
const POOL = {
  mixed6: cashPool(STAKE, 3, 6, 'Mixed'),
  mixed2: cashPool(STAKE, 3, 2, 'Mixed'),
  tough6: cashPool(STAKE, 3, 6, 'Tough'),
  sng6: sitAndGoPool(3, 6),
};

/** Session ids in start order; start order differs from sessionId order. */
const IDS = ['7', '2', '9', '4', '5'];
const sessionAt = (s: number, hands = 1000): StatSession => ({
  sessionId: (IDS[s] as string).repeat(32),
  startedAt: new Date(Date.UTC(2026, 10, 1, s)),
  hands,
  ended: true,
});

interface Stored {
  readonly records: readonly HandRecord[];
  readonly sessions: readonly SessionRecord[];
}

/** The records as trendData() returns them: parsed, then reduced to trend hands, in the order given. */
const dataOf = ({ records, sessions }: Stored, order = shuffled<HandRecord>): TrendData => ({
  hands: order(records).map((r) => trendHand(parseHandRecord(r))),
  sessionStarts: new Map(sessions.map((s) => [s.sessionId, s.startedAt])),
});

const bySessionId = (records: readonly HandRecord[]): HandRecord[] =>
  [...records].sort((a, b) =>
    a.sessionId < b.sessionId ? -1 : a.sessionId > b.sessionId ? 1 : a.handNumber - b.handNumber,
  );

const CORRECT: DecisionGrade = { grade: 'correct', hinted: false };
const UNHINTED_MAJOR: DecisionGrade = { grade: 'major', hinted: false };
const HINTED_MAJOR: DecisionGrade = { grade: 'major', hinted: true };

/** Five REVIEW_FOUR sessions of 1,000: `first` unhinted Majors in the first-started session (plus 20 hinted ones),
 *  100 in each middle session, and `last(n, d)` grading the last-started session. */
function layout(
  first: number,
  last: (handNumber: number, decision: number) => DecisionGrade,
): Stored {
  return statRecords(
    IDS.map((_, s) => sessionAt(s)),
    (s, n, d) => {
      if (s === 0) {
        if (d === 0 && n <= first) return UNHINTED_MAJOR;
        if (d === 1 && n > 100 && n <= 120) return HINTED_MAJOR;
        return CORRECT;
      }
      if (s === 4) return last(n, d);
      return d === 0 && n <= 100 ? UNHINTED_MAJOR : CORRECT;
    },
  );
}
const lastWith =
  (unhinted: number, hinted = 0) =>
  (n: number, d: number) =>
    d !== 0
      ? CORRECT
      : n <= unhinted
        ? UNHINTED_MAJOR
        : n <= unhinted + hinted
          ? HINTED_MAJOR
          : CORRECT;

/** Markup with React's text separators removed. */
const render = (view: StatisticsView | undefined | null, filter?: TrendFilter): string =>
  renderToString(<StatisticsScreen view={view} onHome={() => undefined} filter={filter} />).replace(
    /<!-- -->/g,
    '',
  );
const majorCard = (html: string): string =>
  html.slice(
    html.indexOf('aria-labelledby="stats-major-title"'),
    html.indexOf('aria-labelledby="stats-bb100-title"'),
  );
const bb100Card = (html: string): string => {
  const from = html.indexOf('aria-labelledby="stats-bb100-title"');
  const end = html.indexOf('</section>', from);
  return html.slice(from, end);
};
const verdictParagraphs = (html: string): string[] =>
  html.match(/<p class="stats-g2-verdict"[^>]*>[^<]*<\/p>/g) ?? [];

const HEADS_UP_CASH: TrendFilter = { tableSize: 'heads-up', gameType: 'cash', lineUp: 'all' };

/** The SPEC-05 store: real cash and sit-and-go pools, 900 records with a hinted decision, Majors everywhere. */
function mixedStore(): Stored {
  const parts = [
    cloneRecords(POOL.mixed6, sessionAt(0)),
    cloneSitAndGo(POOL.sng6, sessionAt(1), 3),
    cloneRecords(POOL.mixed2, sessionAt(2)),
    cloneSitAndGo(POOL.sng6, sessionAt(3), 2),
    cloneRecords(POOL.tough6, sessionAt(4)),
  ];
  const chronological = parts.flatMap((p) => p.records);
  const candidates = chronological.filter((r) => r.decisions.length > 0);
  const stride = Math.floor(candidates.length / 900);
  const hinted = new Set(candidates.filter((_, i) => i % stride === 0).slice(0, 900));
  const records = chronological.map((r, i) =>
    withGrades(r, (d) => {
      const v = (i * 13 + d * 5) % 17;
      return {
        grade: v < 2 ? 'major' : v < 5 ? 'minor' : 'correct',
        hinted: hinted.has(r) && d === 0,
      };
    }),
  );
  return { records, sessions: parts.map((p) => p.session) };
}

/** §5 rule 4 from the raw records: by session start, then hand number. */
function recompute({ records, sessions }: Stored): G2Verdict {
  const start = new Map(sessions.map((s) => [s.sessionId, Date.parse(s.startedAt)]));
  const ordered = [...records].sort(
    (a, b) =>
      (start.get(a.sessionId) as number) - (start.get(b.sessionId) as number) ||
      a.handNumber - b.handNumber,
  );
  const majors = (rs: readonly HandRecord[]): number =>
    rs.reduce(
      (n, r) => n + r.decisions.filter((d) => !d.hinted && d.grade.grade === 'major').length,
      0,
    );
  const base = majors(ordered.slice(0, 1000));
  const later = majors(ordered.slice(4000, 5000));
  return {
    baseline: bbPer100(base, 1, 1000),
    later: bbPer100(later, 1, 1000),
    met: 2 * later <= base,
  };
}

const MIXED = mixedStore();

describe('G-2 verdict (TASK-11.11)', () => {
  it('AC#1 4,999 stored hands of any kind show no G-2 verdict', () => {
    const last = MIXED.records.findLast((r) => r.sessionId === sessionAt(4).sessionId);
    const fewer: Stored = { ...MIXED, records: MIXED.records.filter((r) => r !== last) };
    expect(fewer.records).toHaveLength(4999);
    const data = dataOf(fewer);
    expect(g2Verdict(orderHands(data))).toBeNull();
    for (const filter of [ALL_TRENDS, HEADS_UP_CASH]) {
      const view = filteredStatisticsView(data, filter, 'hands');
      expect(view.g2Verdict).toBeUndefined();
      const html = render(view, filter);
      expect(html).not.toContain('stats-g2-verdict');
      expect(html).not.toContain('G-2 goal met');
      expect(html).not.toContain('G-2 goal not met');
    }
    const full = dataOf(MIXED);
    for (const filter of [ALL_TRENDS, HEADS_UP_CASH]) {
      expect(filteredStatisticsView(full, filter, 'hands').g2Verdict).toBeDefined();
    }
  });

  it('AC#2 rates 6.2 and 3.1 show G-2 goal met', () => {
    const stored = layout(62, lastWith(31));
    const view = filteredStatisticsView(dataOf(stored), ALL_TRENDS, 'hands');
    expect(view.g2Verdict).toEqual({ baseline: 6.2, later: 3.1, met: true });
    const html = render(view);
    const paragraphs = verdictParagraphs(majorCard(html));
    expect(paragraphs).toEqual([
      '<p class="stats-g2-verdict" data-met="true">G-2 goal met: 3.1 Major errors per 100 hands in hands 4,001–5,000, at most half your first-1,000 rate of 6.2.</p>',
    ]);
    expect(verdictParagraphs(html)).toHaveLength(1);
    expect(html).not.toContain('G-2 goal not met');
    const bySession = filteredStatisticsView(dataOf(stored, bySessionId), ALL_TRENDS, 'hands');
    expect(bySession.g2Verdict).toEqual(view.g2Verdict);
  });

  it('AC#3 rates 6.2 and 3.2 show G-2 goal not met', () => {
    const view = filteredStatisticsView(dataOf(layout(62, lastWith(32))), ALL_TRENDS, 'hands');
    expect(view.g2Verdict).toEqual({ baseline: 6.2, later: 3.2, met: false });
    expect(verdictParagraphs(majorCard(render(view)))).toEqual([
      '<p class="stats-g2-verdict" data-met="false">G-2 goal not met: 3.2 Major errors per 100 hands in hands 4,001–5,000, more than half your first-1,000 rate of 6.2.</p>',
    ]);
  });

  it('AC#4 30 unhinted and 40 hinted Majors give 3.0 and the goal is met', () => {
    const data = dataOf(layout(62, lastWith(30, 40)));
    const verdict = g2Verdict(orderHands(data));
    expect(verdict).toEqual({ baseline: 6.2, later: 3.0, met: true });
    const text = g2VerdictText(verdict as G2Verdict);
    expect(text).toContain('G-2 goal met');
    expect(text).toContain('3.0');
    expect(render(filteredStatisticsView(data, ALL_TRENDS, 'hands'))).toContain(text);
    const control = dataOf(layout(62, lastWith(70)));
    expect(g2Verdict(orderHands(control))).toEqual({ baseline: 6.2, later: 7.0, met: false });
  });

  it('AC#5 Cash and Heads-up show the same G-2 verdict as All', () => {
    expect(MIXED.records).toHaveLength(5000);
    expect(MIXED.records.filter((r) => r.decisions.some((d) => d.hinted))).toHaveLength(900);
    expect(
      MIXED.records.some((r) => r.decisions.some((d) => d.hinted && d.grade.grade === 'major')),
    ).toBe(true);
    for (const { sessionId } of MIXED.sessions) {
      const majors = MIXED.records.filter(
        (r) =>
          r.sessionId === sessionId &&
          r.decisions.some((d) => !d.hinted && d.grade.grade === 'major'),
      );
      expect(majors.length).toBeGreaterThan(0);
    }
    const data = dataOf(MIXED);
    const all = filteredStatisticsView(data, ALL_TRENDS, 'hands');
    const headsUpCash = filteredStatisticsView(data, HEADS_UP_CASH, 'hands');
    expect(headsUpCash.hands).toBe(1000);
    expect(headsUpCash.g2Verdict).toBeDefined();
    expect(headsUpCash.g2Verdict).toEqual(all.g2Verdict);
    expect(all.g2Verdict).toEqual(recompute(MIXED));
    const paragraph = verdictParagraphs(render(all));
    expect(paragraph).toHaveLength(1);
    expect(verdictParagraphs(render(headsUpCash, HEADS_UP_CASH))).toEqual(paragraph);

    for (const [tableSize] of TABLE_SIZE_OPTIONS) {
      for (const [gameType] of GAME_TYPE_OPTIONS) {
        for (const [lineUp] of LINE_UP_OPTIONS) {
          const filter = { tableSize, gameType, lineUp };
          expect(filteredStatisticsView(data, filter, 'hands').g2Verdict).toEqual(all.g2Verdict);
        }
      }
    }
    for (const [grouping] of GROUPING_OPTIONS) {
      const view = filteredStatisticsView(data, HEADS_UP_CASH, grouping);
      expect(view.g2Verdict).toEqual(all.g2Verdict);
    }
  });

  it('AC#6 the Major and BB/100 captions use the same (G-n) convention', () => {
    const view = filteredStatisticsView(dataOf(MIXED), ALL_TRENDS, 'hands');
    expect(view.chart.kind).toBe('points');
    expect(view.g2Target).not.toBeNull();
    expect(view.bb100.kind).toBe('points');
    const html = render(view);
    const majorCaption = /<p class="stats-goal">([^<]*)<\/p>/.exec(majorCard(html))?.[1];
    const bb100Caption = /<p class="stats-goal">([^<]*)<\/p>/.exec(bb100Card(html))?.[1];
    expect(majorCaption).toBe('Dashed line: half your first-1,000 rate (G-2)');
    expect(bb100Caption).toBe('Dashed line: break-even (G-3)');
    expect(majorCaption).toBe(G2_CAPTION);
    expect(bb100Caption).toBe(BB100_GOAL);
    expect(majorCaption?.endsWith('(G-2)')).toBe(true);
    expect(bb100Caption?.endsWith('(G-3)')).toBe(true);
    const doc = readFileSync(new URL('../../docs/stats/trends.md', import.meta.url), 'utf8');
    expect(doc).toContain('Q-3');
    expect(doc).toContain('Dashed line: break-even (G-3)');
  });
});
