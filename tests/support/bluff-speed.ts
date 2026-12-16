import { decideStyleTraced } from '../../src/bots/decide';
import { seatLineUp } from '../../src/bots/lineup';
import type { StyleName } from '../../src/bots/style';
import { botDecisionSeed, botRandom } from '../../src/engine/bot-random';
import type { PlayerView } from '../../src/engine/player-view';
import { runPlaytest, type PlaytestOptions } from '../../src/playtest/runner';
import { handleAdviceRequest } from '../../src/table/advice-service';
import { BOT_SPEED_SIZES, BOT_SPEED_STYLES, cellQuotas, p95 } from './bot-speed';

// REQ-117.1 bot decision timing in Node (TASK-16.13): the REQ-055.3 mix plus 2-opponent flop/river bluff spots.
export const BLUFF_SPOT_HANDS = 20_000;
export const BLUFF_SPOT_QUOTA = 20;
export const BLUFF_SPOT_STREETS = ['flop', 'river'] as const;
/** Styles whose bluff spots must have the fold chance computed (Q-1). */
export const FOLD_CHANCE_STYLES: readonly StyleName[] = ['TAG', 'Maniac'];

export interface DecisionPoint {
  view: PlayerView;
  seed: number;
}

const USER_SEAT = 1;

/** street is flop or river and exactly 2 players other than view.seat have not folded. */
export function isBluffSpot(view: PlayerView): boolean {
  if (view.street !== 'flop' && view.street !== 'river') return false;
  return view.players.filter((p) => p.seat !== view.seat && !p.folded).length === 2;
}

/** points[floor(k * n / quota)] for k = 0..quota-1; RangeError "<label>: only <n> decision points, need <quota>". */
export function evenlySpaced<T>(points: readonly T[], quota: number, label: string): T[] {
  if (points.length < quota) {
    throw new RangeError(`${label}: only ${points.length} decision points, need ${quota}`);
  }
  return Array.from(
    { length: quota },
    (_, k) => points[Math.floor((k * points.length) / quota)] as T,
  );
}

/** True iff decideStyleTraced(view, style, botRandom(seed)).bluff carries foldChance. */
export function foldChanceComputed(point: DecisionPoint, style: StyleName): boolean {
  const { bluff } = decideStyleTraced(point.view, style, botRandom(point.seed));
  return bluff !== null && 'foldChance' in bluff;
}

/** Runs a playtest and returns every bot decision point (seat ≠ user) that passes keep, with its bot seed. */
function collectPoints(
  options: PlaytestOptions,
  keep: (view: PlayerView) => boolean,
): DecisionPoint[] {
  const points: DecisionPoint[] = [];
  let buffered: PlayerView[] = [];
  runPlaytest(
    options,
    (hand) => {
      for (const view of buffered) {
        points.push({ view, seed: botDecisionSeed(hand.record.replayCode, view) });
      }
      buffered = [];
    },
    {
      onAction: (step, view) => {
        if (step.action.seat !== USER_SEAT && view !== undefined && keep(view)) buffered.push(view);
        return [];
      },
    },
  );
  return points;
}

/** The REQ-055.3 mix: per style, cellQuotas() samples from all-style tables at 2/6/10 seats, 200 hands, seed 42. */
export function generalSamples(style: StyleName): DecisionPoint[] {
  const bySize = new Map(
    BOT_SPEED_SIZES.map((size) => [
      size,
      collectPoints(
        { hands: 200, seed: 42, size, seatStyles: Array<StyleName>(size - 1).fill(style) },
        () => true,
      ),
    ]),
  );
  return cellQuotas().flatMap(({ size, street, quota }) =>
    evenlySpaced(
      (bySize.get(size) ?? []).filter((point) => point.view.street === street),
      quota,
      `${style} ${size} seats ${street}`,
    ),
  );
}

/** Per style: BLUFF_SPOT_QUOTA flop + BLUFF_SPOT_QUOTA river bluff spots from one Mixed run; for
 *  FOLD_CHANCE_STYLES only spots with foldChanceComputed. */
export function bluffSpotSamples(): Map<StyleName, DecisionPoint[]> {
  const seatStyle = new Map(
    seatLineUp('Mixed', 6, USER_SEAT).map((seat) => [seat.seat, seat.style]),
  );
  const points = collectPoints(
    { hands: BLUFF_SPOT_HANDS, seed: 42, size: 6, lineUp: 'Mixed' },
    isBluffSpot,
  );
  return new Map(
    BOT_SPEED_STYLES.map((style) => [
      style,
      BLUFF_SPOT_STREETS.flatMap((street) =>
        evenlySpaced(
          points.filter(
            (point) =>
              seatStyle.get(point.view.seat) === style &&
              point.view.street === street &&
              (!FOLD_CHANCE_STYLES.includes(style) || foldChanceComputed(point, style)),
          ),
          BLUFF_SPOT_QUOTA,
          `${style} ${street}`,
        ),
      ),
    ]),
  );
}

/** Wall ms per point, timed around handleAdviceRequest({id, kind:'bot', view, style, seed}); throws on ok:false. */
export function timeDecisions(style: StyleName, points: readonly DecisionPoint[]): number[] {
  return points.map(({ view, seed }, id) => {
    const start = performance.now();
    const response = handleAdviceRequest({ id, kind: 'bot', view, style, seed });
    const ms = performance.now() - start;
    if (!response.ok) {
      throw new Error(
        `${style} decision failed: ${response.error.name}: ${response.error.message}`,
      );
    }
    return ms;
  });
}

/** "<style> bluff spots: p95 <x.xx> ms over <n> decisions (limit <limit> ms)" */
export function bluffSpotReport(
  style: StyleName,
  timesMs: readonly number[],
  limitMs: number,
): string {
  return `${style} bluff spots: p95 ${p95(timesMs).toFixed(2)} ms over ${timesMs.length} decisions (limit ${limitMs} ms)`;
}

/** "<style> bluff spots: p95 <x.xx> ms > <limit> ms" per failing style; [] when all within. */
export function slowBluffSpots(
  results: readonly { style: StyleName; timesMs: readonly number[] }[],
  limitMs: number,
): string[] {
  return results.flatMap(({ style, timesMs }) => {
    const value = p95(timesMs);
    return value > limitMs
      ? [`${style} bluff spots: p95 ${value.toFixed(2)} ms > ${limitMs} ms`]
      : [];
  });
}
