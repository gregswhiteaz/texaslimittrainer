import { sessionLeaks } from '../stats/leaks';
import { parseSessionReport, rateTiles, reportView, type SessionReport } from './session-report';
import { GAME_LABEL } from './table-view';

// TASK-2.16: Home's "Last session" panel, computed from the latest stored Session Report (D-1, D-2).

export interface LatestReport {
  /** null when no valid report is stored. */
  readonly report: SessionReport | null;
  /** One error per stored value that failed parseSessionReport. */
  readonly rejected: readonly Error[];
}

export interface SnapshotTile {
  readonly key: 'hands' | 'bb100' | 'finish' | 'major';
  readonly label: 'Hands' | 'BB/100' | 'Result' | 'Major errors /100';
  readonly value: string;
}

export interface HomeSnapshot {
  /** "Cash · 6 players · $4/$8" or "Sit-and-go · 6 players" (A-3). */
  readonly line: string;
  /** Hands, then BB/100 (cash only) or Result (sit-and-go with a finishing position, TASK-5.9), then
   *  Major errors /100 (only with `errors`, A-5). */
  readonly tiles: readonly SnapshotTile[];
  /** The first-ranked leak's title, 'none', or null when the report has no leakCounts (A-5). */
  readonly topLeak: string | null;
}

export interface LatestReportReader {
  /** findLatestReport of every value in the reports store. */
  latestReport(): Promise<LatestReport>;
}

/** Later endedAt, then later startedAt, then greater sessionId (A-1). */
function isLater(a: SessionReport, b: SessionReport): boolean {
  const ended = Date.parse(a.endedAt) - Date.parse(b.endedAt);
  if (ended !== 0) return ended > 0;
  const started = Date.parse(a.startedAt) - Date.parse(b.startedAt);
  if (started !== 0) return started > 0;
  return a.sessionId > b.sessionId;
}

/** Parses each stored value; invalid ones are collected in `rejected`. The latest of the rest wins (A-1).
 *  Never throws. */
export function findLatestReport(values: readonly unknown[]): LatestReport {
  let report: SessionReport | null = null;
  const rejected: Error[] = [];
  for (const value of values) {
    let parsed: SessionReport;
    try {
      parsed = parseSessionReport(value);
    } catch (error) {
      rejected.push(error instanceof Error ? error : new Error(String(error)));
      continue;
    }
    if (report === null || isLater(parsed, report)) report = parsed;
  }
  return { report, rejected };
}

/** True only when the reports store held no value at all (TASK-2.17 A-1). */
export function isFirstUse(latest: LatestReport): boolean {
  return latest.report === null && latest.rejected.length === 0;
}

/** The panel's text for `report`, through the report screen's own functions so the values match (D-1). */
export function homeSnapshot(report: SessionReport): HomeSnapshot {
  const { gameType, players, stake, handsPlayed } = report;
  const cash = gameType === 'cash';
  const tiles: SnapshotTile[] = [{ key: 'hands', label: 'Hands', value: String(handsPlayed) }];
  const viewTiles = reportView(report).tiles;
  const bb100 = viewTiles.find((tile) => tile.key === 'bb100');
  if (bb100 !== undefined) tiles.push({ key: 'bb100', label: 'BB/100', value: bb100.value });
  const finish = viewTiles.find((tile) => tile.key === 'finish');
  if (finish !== undefined) tiles.push({ key: 'finish', label: 'Result', value: finish.value });
  const major = rateTiles(report).find((tile) => tile.key === 'major');
  if (major !== undefined) {
    tiles.push({ key: 'major', label: 'Major errors /100', value: major.value });
  }
  return {
    line:
      `${GAME_LABEL[gameType]} · ${players} players` +
      (cash ? ` · $${stake.smallBet}/$${stake.bigBet}` : ''),
    tiles,
    topLeak:
      report.leakCounts === undefined
        ? null
        : (sessionLeaks(report.leakCounts)[0]?.title ?? 'none'),
  };
}
