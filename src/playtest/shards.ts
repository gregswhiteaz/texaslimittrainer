// The 1,000,000-hand sharded playtest (TASK-1.17): one `npm run playtest` child per table size, combined.
// With --lineups (TASK-6.9): one child per line-up preset and table size.
// With --games (TASK-5.10): half cash, half sit-and-go, one child per game type, line-up preset and table size.
// With --strength (TASK-6.12): TAG against five bots of each weaker style, pooled across shards.
import type { StyleName } from '../bots/style';
import { INVARIANTS } from '../engine/invariants';
import type { CliIo } from './cli';
import { fixed, mergeTally, newTally, winRateOfTally, type Tally, type WinRate } from './winrate';

export const MILLION_HANDS = 1_000_000;
export const SHARD_SIZES: readonly number[] = [2, 3, 4, 5, 6, 7, 8, 9, 10];
export const SHARD_SEED_BASE = 1_000_000;
const MAX_HANDS = 1_000_000_000;
export type ShardLineUp = 'mixed' | 'tough' | 'soft';
export const LINEUP_SHARD_PRESETS: readonly ShardLineUp[] = ['mixed', 'tough', 'soft'];
const LINEUP_SHARDS = LINEUP_SHARD_PRESETS.length * SHARD_SIZES.length;
export const GAME_SHARDS = 2 * LINEUP_SHARDS;
export type StrengthLineUp =
  | 'tag,calling-station,calling-station,calling-station,calling-station,calling-station'
  | 'tag,maniac,maniac,maniac,maniac,maniac'
  | 'tag,rock,rock,rock,rock,rock';
export const STRENGTH_LINE_UPS: readonly StrengthLineUp[] = [
  'tag,calling-station,calling-station,calling-station,calling-station,calling-station',
  'tag,maniac,maniac,maniac,maniac,maniac',
  'tag,rock,rock,rock,rock,rock',
];
/** Line-ups whose TAG result is reported with no pass bar (REQ-030.2, TASK-6.32 Q-1). */
export const REPORT_ONLY_LINE_UPS: readonly StrengthLineUp[] = [
  'tag,maniac,maniac,maniac,maniac,maniac',
];
export const STRENGTH_HANDS = 300_000;
const STRENGTH_SHARD_HANDS = 100_000;
const STRENGTH_SEED = 42;
const STRENGTH_SIZE = 6;
const POOL_STYLES: readonly StyleName[] = ['TAG', 'Calling station', 'Maniac', 'Rock'];
const isStrengthLineUp = (lineUp: string | undefined): lineUp is StrengthLineUp =>
  STRENGTH_LINE_UPS.some((s) => s === lineUp);

export interface Shard {
  /** 1-based. */
  readonly index: number;
  readonly size: number;
  readonly hands: number;
  readonly seed: number;
  /** Line-up and strength shards only: passed as `--lineup <name or per-seat list>`. */
  readonly lineUp?: ShardLineUp | StrengthLineUp;
  /** --games sit-and-go shards only: passed as `--game sng`. Absent = cash. */
  readonly game?: 'sng';
}
export interface ShardRun {
  /** null when the child was killed or never started. */
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}
export type ShardRunner = (shard: Shard) => Promise<ShardRun>;
export interface ShardResult {
  readonly shard: Shard;
  readonly run: ShardRun;
  readonly passed: boolean;
  readonly handsPlayed: number;
  readonly violations: number;
  readonly violationCounts: Readonly<Record<string, number>>;
  readonly problem: string | null;
  /** Sit-and-go shards whose report matched only. */
  readonly sitAndGos?: SitAndGoCounts;
}
export interface SitAndGoCounts {
  readonly started: number;
  readonly finished: number;
  readonly problems: number;
}
export interface CombinedReport {
  readonly shards: number;
  readonly passed: number;
  readonly handsPlayed: number;
  readonly violations: number;
  readonly violationCounts: Readonly<Record<string, number>>;
}
export type MillionArgs =
  | {
      readonly kind: 'run';
      readonly hands: number;
      readonly lineUps: boolean;
      readonly strength: boolean;
      /** Present only when --games is given. */
      readonly games?: true;
    }
  | { readonly kind: 'help' }
  | { readonly kind: 'error'; readonly message: string };

export const MILLION_USAGE =
  'Usage: npm run playtest:million -- [--hands <9-1000000000>] [--lineups | --strength | --games]\n' +
  'Defaults: --hands 1000000; cash hands spread over table sizes 2 to 10, one shard per size with seed 1000000 + size\n' +
  '--lineups: cash hands spread over line-ups mixed, tough and soft at table sizes 2 to 10, one shard per line-up and size (27 or more hands)\n' +
  "--strength: TAG against five Calling stations, five Maniacs and five Rocks at table size 6 (300000 hands by default, 6 or more), at most 100000 hands per shard, seeds 42 up within each line-up; fails unless TAG's pooled lower 95% bound is above 0 BB/100 against the Calling stations and the Rocks; the Maniac table is reported only (REQ-030.2)\n" +
  '--games: cash and sit-and-go hands, half each (cash gets the odd hand), over line-ups mixed, tough and soft at table sizes 2 to 10, one shard per game type, line-up and size (54 or more hands); each sit-and-go shard checks 1500 starting chips, the level for each hand number, no refilled seat and one player holding all the chips at the end\n';

/** Leftover hands go one each to the smallest table sizes first (A-2). */
export function planShards(totalHands: number): Shard[] {
  if (!Number.isInteger(totalHands) || totalHands < SHARD_SIZES.length || totalHands > MAX_HANDS) {
    throw new RangeError('Total hands must be a whole number from 9 to 1000000000');
  }
  const base = Math.floor(totalHands / SHARD_SIZES.length);
  const extra = totalHands % SHARD_SIZES.length;
  return SHARD_SIZES.map((size, i) => ({
    index: i + 1,
    size,
    hands: base + (i < extra ? 1 : 0),
    seed: SHARD_SEED_BASE + size,
  }));
}

/** Preset-major (mixed 2..10, tough, soft); seed 1000000 + 100 × (preset position + 1) + size (A-1); leftover hands
 *  go one each to the earliest shards (A-2). */
export function planLineUpShards(totalHands: number): Shard[] {
  if (!Number.isInteger(totalHands) || totalHands < LINEUP_SHARDS || totalHands > MAX_HANDS) {
    throw new RangeError('Total hands must be a whole number from 27 to 1000000000');
  }
  const base = Math.floor(totalHands / LINEUP_SHARDS);
  const extra = totalHands % LINEUP_SHARDS;
  return LINEUP_SHARD_PRESETS.flatMap((lineUp, p) =>
    SHARD_SIZES.map((size, i) => {
      const index = p * SHARD_SIZES.length + i + 1;
      return {
        index,
        size,
        hands: base + (index <= extra ? 1 : 0),
        seed: SHARD_SEED_BASE + 100 * (p + 1) + size,
        lineUp,
      };
    }),
  );
}

/** Cash gets ceil(T/2) hands and sit-and-go floor(T/2), each split as planLineUpShards (A-1); cash shards 1-27, then
 *  sit-and-go shards 28-54 at seed 1000000 + 100 × (preset position + 4) + size (A-2). */
export function planGameShards(totalHands: number): Shard[] {
  if (!Number.isInteger(totalHands) || totalHands < GAME_SHARDS || totalHands > MAX_HANDS) {
    throw new RangeError('Total hands must be a whole number from 54 to 1000000000');
  }
  const sng = planLineUpShards(Math.floor(totalHands / 2)).map((shard): Shard => ({
    ...shard,
    index: shard.index + LINEUP_SHARDS,
    seed: shard.seed + 300,
    game: 'sng',
  }));
  return [...planLineUpShards(Math.ceil(totalHands / 2)), ...sng];
}

/** A-6: floor(T/3) hands per line-up (leftovers to the earliest), each split into ceil(L/100000) shards (leftovers
 *  to the earliest) at seeds 42 up; shards numbered line-up-major. */
export function planStrengthShards(totalHands: number): Shard[] {
  const count = STRENGTH_LINE_UPS.length;
  if (!Number.isInteger(totalHands) || totalHands < 2 * count || totalHands > MAX_HANDS) {
    throw new RangeError('Total hands must be a whole number from 6 to 1000000000');
  }
  const shards: Shard[] = [];
  STRENGTH_LINE_UPS.forEach((lineUp, p) => {
    const hands = Math.floor(totalHands / count) + (p < totalHands % count ? 1 : 0);
    const parts = Math.ceil(hands / STRENGTH_SHARD_HANDS);
    for (let j = 0; j < parts; j++) {
      shards.push({
        index: shards.length + 1,
        size: STRENGTH_SIZE,
        hands: Math.floor(hands / parts) + (j < hands % parts ? 1 : 0),
        seed: STRENGTH_SEED + j,
        lineUp,
      });
    }
  });
  return shards;
}

export function shardArgs(shard: Shard): string[] {
  const args = [
    '--hands',
    String(shard.hands),
    '--seed',
    String(shard.seed),
    '--size',
    String(shard.size),
  ];
  if (shard.game !== undefined) args.push('--game', shard.game);
  return shard.lineUp === undefined ? args : [...args, '--lineup', shard.lineUp];
}

/** The `npm run playtest` entry, which passes no seams, so every shard uses the default checker. */
export function shardNodeArgs(shard: Shard): string[] {
  return [
    '--import',
    './tools/playtest/resolve-ts.js',
    'tools/playtest/main.ts',
    ...shardArgs(shard),
  ];
}

const PAIR = /^([a-z0-9-]+) ([0-9]+)$/;

/** The id → count pairs of a `Violations by invariant: ` line, or undefined if malformed. */
function parseCounts(text: string): Record<string, number> | undefined {
  const counts: Record<string, number> = {};
  for (const pair of text.split(', ')) {
    const match = PAIR.exec(pair);
    if (match === null) return undefined;
    counts[match[1] as string] = Number(match[2]);
  }
  return counts;
}

const SIT_AND_GOS =
  /^Sit-and-gos: ([0-9]+) started, ([0-9]+) ended with one player holding all the chips, ([0-9]+) structure problems$/;

function checkReport(
  shard: Shard,
  run: ShardRun,
): { violations: number; counts: Record<string, number>; sitAndGos?: SitAndGoCounts } | string {
  if (run.code === null) return 'stopped before finishing';
  if (run.code !== 0 && run.code !== 1) return `exit code ${run.code}`;
  const mismatch = 'report does not match the shard plan';
  const lines = run.stdout.split('\n');
  const options = `Options: ${shardArgs(shard).join(' ')}`;
  if (lines.filter((line) => line === options).length !== 1) return mismatch;
  if (!lines.includes(`Hands played: ${shard.hands}`)) return mismatch;
  const violationsText = lines
    .find((line) => line.startsWith('Invariant violations: '))
    ?.slice('Invariant violations: '.length);
  if (violationsText === undefined || !/^[0-9]+$/.test(violationsText)) return mismatch;
  const violations = Number(violationsText);
  let sitAndGos: { sitAndGos?: SitAndGoCounts } = {};
  if (shard.game === 'sng') {
    const matches = lines.flatMap((line) => {
      const match = SIT_AND_GOS.exec(line);
      return match === null ? [] : [match];
    });
    const [match] = matches;
    if (matches.length !== 1 || match === undefined) return mismatch;
    const counts = {
      started: Number(match[1]),
      finished: Number(match[2]),
      problems: Number(match[3]),
    };
    if ((run.code === 0) !== (violations === 0 && counts.problems === 0)) return mismatch;
    sitAndGos = { sitAndGos: counts };
  } else if ((run.code === 0) !== (violations === 0)) return mismatch;
  const countsText = lines
    .find((line) => line.startsWith('Violations by invariant: '))
    ?.slice('Violations by invariant: '.length);
  if (countsText === undefined) {
    if (violations > 0) return mismatch;
    return {
      violations,
      counts: Object.fromEntries(INVARIANTS.map((id) => [id, 0])),
      ...sitAndGos,
    };
  }
  const counts = parseCounts(countsText);
  return counts === undefined ? mismatch : { violations, counts, ...sitAndGos };
}

export function readShard(shard: Shard, run: ShardRun): ShardResult {
  const checked = checkReport(shard, run);
  if (typeof checked === 'string') {
    return {
      shard,
      run,
      passed: false,
      handsPlayed: 0,
      violations: 0,
      violationCounts: {},
      problem: checked,
    };
  }
  return {
    shard,
    run,
    passed: checked.violations === 0 && (checked.sitAndGos?.problems ?? 0) === 0,
    handsPlayed: shard.hands,
    violations: checked.violations,
    violationCounts: checked.counts,
    problem: null,
    ...(checked.sitAndGos === undefined ? {} : { sitAndGos: checked.sitAndGos }),
  };
}

/** Counts keyed by every INVARIANTS id, then custom ids in first-seen order. */
export function combineShards(results: readonly ShardResult[]): CombinedReport {
  const violationCounts: Record<string, number> = Object.fromEntries(
    INVARIANTS.map((id) => [id, 0]),
  );
  for (const result of results) {
    for (const [id, count] of Object.entries(result.violationCounts)) {
      const before = Object.hasOwn(violationCounts, id) ? violationCounts[id] : undefined;
      violationCounts[id] = (before ?? 0) + count;
    }
  }
  return {
    shards: results.length,
    passed: results.filter((result) => result.passed).length,
    handsPlayed: results.reduce((sum, result) => sum + result.handsPlayed, 0),
    violations: results.reduce((sum, result) => sum + result.violations, 0),
    violationCounts,
  };
}

export interface BotRowTally {
  readonly style: StyleName;
  readonly hands: number;
  /** On the BB/100 scale. */
  readonly tally: Tally;
}

const BOT_ROW =
  /^Bot: [^,]+, (TAG|Calling station|Maniac|Rock), seat [0-9]+, ([0-9]+) hands, (-?[0-9]+\.[0-9]{2}) BB\/100, 95% CI (?:(-?[0-9]+\.[0-9]{2}) to (-?[0-9]+\.[0-9]{2})|n\/a)$/;

/** Each `Bot:` row's tally on the BB/100 scale rebuilt from its rate and CI (A-4); malformed lines are ignored. */
export function parseBotRows(stdout: string): BotRowTally[] {
  return stdout.split('\n').flatMap((line) => {
    const match = BOT_ROW.exec(line);
    if (match === null) return [];
    const hands = Number(match[2]);
    const sd =
      match[4] === undefined
        ? 0
        : (((Number(match[5]) - Number(match[4])) / 2) * Math.sqrt(hands)) / 1.96;
    const tally = { hands, mean: Number(match[3]), m2: sd * sd * (hands - 1) };
    return [{ style: match[1] as StyleName, hands, tally }];
  });
}

export interface PooledRate {
  readonly lineUp: StrengthLineUp;
  readonly style: StyleName;
  readonly rate: WinRate;
}

/** Each strength line-up's styles (TAG, Calling station, Maniac, Rock order; only those seen) pooled over the
 *  shards without a problem. */
export function poolStrength(results: readonly ShardResult[]): PooledRate[] {
  return STRENGTH_LINE_UPS.flatMap((lineUp) => {
    const tallies = new Map<StyleName, Tally>();
    for (const { shard, run, problem } of results) {
      if (shard.lineUp !== lineUp || problem !== null) continue;
      for (const row of parseBotRows(run.stdout)) {
        tallies.set(row.style, mergeTally(tallies.get(row.style) ?? newTally(), row.tally));
      }
    }
    return POOL_STYLES.flatMap((style) => {
      const tally = tallies.get(style);
      // bigBet 100 keeps the BB/100 scale unchanged.
      return tally === undefined ? [] : [{ lineUp, style, rate: winRateOfTally(tally, 100) }];
    });
  });
}

/** The pooled and TAG strength lines of every strength line-up, and whether every judged TAG lower bound is above 0. */
function strengthLines(results: readonly ShardResult[]): { lines: string[]; passed: boolean } {
  const pooled = poolStrength(results);
  let passed = true;
  const lines = STRENGTH_LINE_UPS.flatMap((lineUp) => {
    const rows = pooled.filter((row) => row.lineUp === lineUp);
    const lower = rows.find((row) => row.style === 'TAG')?.rate.lower ?? null;
    const ok = lower !== null && lower > 0;
    const reportOnly = REPORT_ONLY_LINE_UPS.includes(lineUp);
    if (!reportOnly) passed &&= ok;
    const verdict = reportOnly ? 'REPORTED (REQ-030.2: no pass bar)' : ok ? 'PASS' : 'FAIL';
    return [
      ...rows.map(({ style, rate }) => {
        const ci =
          rate.lower === null || rate.upper === null
            ? 'n/a'
            : `${fixed(rate.lower)} to ${fixed(rate.upper)}`;
        return `Pooled for line-up ${lineUp}: ${style}, ${rate.hands} hands, ${fixed(rate.bbPer100)} BB/100, 95% CI ${ci}`;
      }),
      `TAG strength for line-up ${lineUp}: lower 95% bound ${lower === null ? 'n/a' : fixed(lower)} BB/100, ${verdict}`,
    ];
  });
  return { lines, passed };
}

const withNewline = (text: string) => (text === '' || text.endsWith('\n') ? text : `${text}\n`);

export function formatMillionReport(totalHands: number, results: readonly ShardResult[]): string {
  const total = results.length;
  const strength = results.some(({ shard }) => isStrengthLineUp(shard.lineUp));
  const games = results.some(({ shard }) => shard.game === 'sng');
  const lineUps = !strength && results.some(({ shard }) => shard.lineUp !== undefined);
  const over = lineUps
    ? 'line-ups mixed, tough and soft at table sizes 2 to 10'
    : 'table sizes 2 to 10';
  let text =
    'TLH Trainer million-hand playtest\n' +
    (strength
      ? `Plan: ${totalHands} cash hands over TAG against five Calling stations, five Maniacs and five Rocks at table size 6 in ${total} shards, seeds 42 up within each line-up\n`
      : games
        ? `Plan: ${totalHands} hands, ${Math.ceil(totalHands / 2)} cash and ${Math.floor(totalHands / 2)} sit-and-go, over ${over} in ${total} shards, one seed per shard\n`
        : `Plan: ${totalHands} cash hands over ${over} in ${total} shards, one seed per shard\n`);
  for (const { shard, run, problem } of results) {
    text += `Shard ${shard.index} of ${total}: npm run playtest -- ${shardArgs(shard).join(' ')}\n`;
    text += withNewline(run.stdout);
    if (problem !== null) {
      text += `Shard ${shard.index} failed: ${problem}\n`;
      if (run.stderr !== '') text += `Shard ${shard.index} stderr:\n${withNewline(run.stderr)}`;
    }
  }
  const combined = combineShards(results);
  const verdicts = strength ? strengthLines(results) : { lines: [], passed: true };
  const counts = Object.entries(combined.violationCounts)
    .map(([id, count]) => `${id} ${count}`)
    .join(', ');
  return (
    text +
    [
      'Combined report',
      `Shards passed: ${combined.passed} of ${combined.shards}`,
      `Hands played: ${combined.handsPlayed}`,
      ...(games ? gameLines(results) : []),
      ...(lineUps && !games
        ? LINEUP_SHARD_PRESETS.map((lineUp) => lineUpHands(lineUp, results))
        : []),
      ...verdicts.lines,
      `Invariant violations: ${combined.violations}`,
      `Violations by invariant: ${counts}`,
      `Result: ${combined.passed === combined.shards && verdicts.passed ? 'PASS' : 'FAIL'}`,
    ]
      .map((line) => `${line}\n`)
      .join('')
  );
}

/** `label` is the game prefix of a --games run (`cash ` or `sit-and-go `), '' otherwise. */
function lineUpHands(lineUp: ShardLineUp, results: readonly ShardResult[], label = ''): string {
  const cells = results
    .filter(({ shard }) => shard.lineUp === lineUp)
    .map(({ shard, handsPlayed }) => `size ${shard.size} ${handsPlayed}`);
  return `Hands for ${label}line-up ${lineUp}: ${cells.join(', ')}`;
}

/** The --games lines before the invariant count: hands by game type, by game, line-up and size, and the summed
 *  sit-and-go check. */
function gameLines(results: readonly ShardResult[]): string[] {
  const cash = results.filter(({ shard }) => shard.game === undefined);
  const sng = results.filter(({ shard }) => shard.game === 'sng');
  const hands = (list: readonly ShardResult[]) =>
    list.reduce((sum, result) => sum + result.handsPlayed, 0);
  const sum = (key: keyof SitAndGoCounts) =>
    sng.reduce((total, result) => total + (result.sitAndGos?.[key] ?? 0), 0);
  return [
    `Hands by game type: cash ${hands(cash)}, sit-and-go ${hands(sng)}`,
    ...LINEUP_SHARD_PRESETS.map((lineUp) => lineUpHands(lineUp, cash, 'cash ')),
    ...LINEUP_SHARD_PRESETS.map((lineUp) => lineUpHands(lineUp, sng, 'sit-and-go ')),
    `Sit-and-gos: ${sum('started')} started, ${sum('finished')} ended with one player holding all the chips, ${sum('problems')} structure problems`,
  ];
}

/** Runs at most `concurrency` shards at a time, starting them in index order; results in shard order. */
export async function runShards(
  shards: readonly Shard[],
  runShard: ShardRunner,
  concurrency: number,
): Promise<ShardResult[]> {
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new RangeError('Concurrency must be a whole number of at least 1');
  }
  const results: ShardResult[] = [];
  let next = 0;
  const worker = async () => {
    while (next < shards.length) {
      const position = next++;
      const shard = shards[position] as Shard;
      let run: ShardRun;
      try {
        run = await runShard(shard);
      } catch (reason) {
        run = { code: null, stdout: '', stderr: String(reason) };
      }
      results[position] = readShard(shard, run);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, shards.length) }, worker));
  return results;
}

const wholeHands = (text: string): number => (/^[0-9]+$/.test(text) ? Number(text) : NaN);

export function parseMillionArgs(argv: readonly string[]): MillionArgs {
  let help = false;
  let lineUps = false;
  let strength = false;
  let games = false;
  let hands: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i];
    if (name === '--help') {
      if (help) return { kind: 'error', message: 'Error: --help given more than once.' };
      help = true;
      continue;
    }
    if (name === '--lineups') {
      if (lineUps) return { kind: 'error', message: 'Error: --lineups given more than once.' };
      lineUps = true;
      continue;
    }
    if (name === '--strength') {
      if (strength) return { kind: 'error', message: 'Error: --strength given more than once.' };
      strength = true;
      continue;
    }
    if (name === '--games') {
      if (games) return { kind: 'error', message: 'Error: --games given more than once.' };
      games = true;
      continue;
    }
    if (name !== '--hands') return { kind: 'error', message: 'Error: unknown option.' };
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) {
      return { kind: 'error', message: 'Error: --hands needs a value.' };
    }
    if (hands !== undefined) {
      return { kind: 'error', message: 'Error: --hands given more than once.' };
    }
    hands = value;
    i++;
  }
  if (help) {
    return hands === undefined && !lineUps && !strength && !games
      ? { kind: 'help' }
      : { kind: 'error', message: 'Error: --help cannot be combined with other options.' };
  }
  if (strength && lineUps) {
    return { kind: 'error', message: 'Error: --strength cannot be combined with --lineups.' };
  }
  if (games) {
    if (lineUps) {
      return { kind: 'error', message: 'Error: --games cannot be combined with --lineups.' };
    }
    if (strength) {
      return { kind: 'error', message: 'Error: --games cannot be combined with --strength.' };
    }
    const value = hands === undefined ? MILLION_HANDS : wholeHands(hands);
    return value >= GAME_SHARDS && value <= MAX_HANDS
      ? { kind: 'run', hands: value, lineUps, strength, games }
      : {
          kind: 'error',
          message: 'Error: --hands must be a whole number from 54 to 1000000000 with --games.',
        };
  }
  if (hands === undefined) {
    return { kind: 'run', hands: strength ? STRENGTH_HANDS : MILLION_HANDS, lineUps, strength };
  }
  const value = wholeHands(hands);
  const min = strength
    ? 2 * STRENGTH_LINE_UPS.length
    : lineUps
      ? LINEUP_SHARDS
      : SHARD_SIZES.length;
  if (value >= min && value <= MAX_HANDS) return { kind: 'run', hands: value, lineUps, strength };
  return {
    kind: 'error',
    message: strength
      ? 'Error: --hands must be a whole number from 6 to 1000000000 with --strength.'
      : lineUps
        ? 'Error: --hands must be a whole number from 27 to 1000000000 with --lineups.'
        : 'Error: --hands must be a whole number from 9 to 1000000000.',
  };
}

/** Returns the exit code: 0 every shard passed (and with --strength every TAG verdict passed), 1 a violation,
 *  sit-and-go structure problem, failed shard or failed verdict, 2 usage error. */
export async function millionMain(
  argv: readonly string[],
  io: CliIo,
  runShard: ShardRunner,
  concurrency: number,
): Promise<number> {
  const parsed = parseMillionArgs(argv);
  if (parsed.kind === 'error') {
    io.err(`${parsed.message}\n${MILLION_USAGE}`);
    return 2;
  }
  if (parsed.kind === 'help') {
    io.out(MILLION_USAGE);
    return 0;
  }
  const plan = parsed.games
    ? planGameShards(parsed.hands)
    : parsed.strength
      ? planStrengthShards(parsed.hands)
      : parsed.lineUps
        ? planLineUpShards(parsed.hands)
        : planShards(parsed.hands);
  const results = await runShards(plan, runShard, concurrency);
  io.out(formatMillionReport(parsed.hands, results));
  const verdicts = parsed.strength ? strengthLines(results).passed : true;
  return verdicts && results.every((result) => result.passed) ? 0 : 1;
}
