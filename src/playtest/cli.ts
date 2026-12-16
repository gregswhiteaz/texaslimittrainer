import { seatLineUp, seatStyleList, type LineUpPreset, type LineUpSeat } from '../bots/lineup';
import type { StyleName } from '../bots/style';
import { formatCard } from '../engine/cards';
import { isReplayCode, type ReplayCode } from '../engine/deck';
import type { ActionRecord, SeatNumber } from '../engine/hand';
import { checkStep, describeAction, INVARIANTS } from '../engine/invariants';
import { SIT_AND_GO_LEVELS } from '../engine/sit-and-go';
import { AdviceCheck, userAdvice, type AdviseFn } from './advice-check';
import { BluffAudit, bluffAuditLines } from './bluff-audit';
import {
  BluffCheck,
  bluffLimitLines,
  formatBluffReport,
  judgeBluffBands,
  judgeForbiddenBluffs,
  judgePureBluffProfit,
  type JudgedBluffBands,
  NO_BLUFFS,
} from './bluff-check';
import {
  composeChecks,
  GAMES,
  handReplayCode,
  playHand,
  recordStacks,
  runPlaytest,
  summarize,
  toAction,
  type GameType,
  type PlayedHand,
  type PlaytestOptions,
  type PlaytestSeams,
  type PlaytestSummary,
} from './runner';
import { seatStylesPolicyFactory } from './policy';
import { formatRiverCallReport, RiverCallCheck } from './river-calls';
import { formatSitAndGoLines, SitAndGoCheck } from './sng-check';
import { formatStyleReport, STYLE_BANDS, StyleCheck, type StyleBandTable } from './style-check';
import { BotResults, formatBotResults } from './winrate';

export interface CliIo {
  readonly out: (text: string) => void;
  readonly err: (text: string) => void;
}
export type ParsedArgs =
  | {
      readonly kind: 'run';
      readonly options: PlaytestOptions & { readonly game: GameType };
      /** Present only when --check-styles is given. */
      readonly checkStyles?: true;
      /** Present only when --check-advice is given. */
      readonly checkAdvice?: true;
      /** Present only when --check-river-calls is given. */
      readonly checkRiverCalls?: true;
    }
  | {
      readonly kind: 'replay';
      readonly replayCode: ReplayCode;
      readonly size: number;
      readonly button: SeatNumber;
      readonly game: GameType;
      /** --level: the sit-and-go level to deal at (sng only). Absent = level 1. */
      readonly level?: number;
      /** One per seat 1..size; 0 = empty seat. */
      readonly stacks: readonly number[];
      readonly lineUp?: LineUpPreset;
      /** --styles: the style of each seat 2..size (only with lineUp). */
      readonly styles?: readonly StyleName[];
      /** A per-seat --lineup list: the styles of seats 2..size (never with lineUp). */
      readonly seatStyles?: readonly StyleName[];
    }
  | { readonly kind: 'help' }
  | { readonly kind: 'error'; readonly message: string };

export const USAGE =
  'Usage: npm run playtest -- [--hands <1-1000000000>] [--seed <0-9007199254740991>] [--size <2-10>] [--game <cash|sng>] [--lineup <mixed|tough|soft|style of each seat, comma-separated: tag|calling-station|maniac|rock>] [--check-river-calls] [--check-styles] [--check-advice]\n' +
  '       npm run playtest -- --replay-code <32 lowercase hex characters> [--size <2-10>] [--button <seat>] [--game <cash|sng>] [--level <1-10>] [--stacks <one stack per seat, comma-separated, 0 = empty seat>] [--lineup <mixed|tough|soft|style of each seat, comma-separated: tag|calling-station|maniac|rock>] [--styles <style of each seat from 2 up, comma-separated: tag|calling-station|maniac|rock>]\n' +
  'Defaults: --hands 10000 --seed 42 --size 6 --button 1 --game cash; --stacks gives every seat $160 (cash) or 1500 (sng)\n' +
  "--lineup: seat 1 plays the user (TAG) and seats 2 and up play the preset's styles, or the listed style of each seat (seat 1 must be tag); without it every seat plays TAG\n" +
  "--check-styles: exit 1 unless every seated bot style's VPIP, PFR and aggression is inside its target band, every mixed spot that came up at least 10 times used both actions (rarer spots are listed as not judged), and TAG's river bluff share and heads-up c-bet rate on an all-TAG 6-max cash run, and the Maniac's on a Mixed 6-max cash run, are inside their REQ-111 bands, and TAG's pure bluffs on an all-TAG 6-max cash run win without a showdown at least as often as their mean break-even fold rate (REQ-112.1), and the Rock never makes a continuation-bet bluff, river bluff or semi-bluff raise, and the Calling station never bluffs, and every recorded bluff meets the bluff rules' conditions (REQ-110 audit, listed as Bluff audit violation lines); the bands are judged over 100,000 hands (REQ-027, REQ-111, REQ-112), so shorter runs can fail from sample noise\n" +
  '--check-advice: recompute the advice and grade at every decision point and exit 1 if any recomputation differs from the first\n' +
  "--check-river-calls: seat 1 follows the advice (the hint's recommended move) instead of playing TAG; print its river calls of a bot bet or raise with their mean result in big bets per call (net chips from the call to the end of the hand) and 95% confidence interval, and exit 1 unless the mean is at least 0 (REQ-114.3); needs --lineup\n";

const VALUE_OPTIONS = [
  '--hands',
  '--seed',
  '--size',
  '--replay-code',
  '--button',
  '--game',
  '--level',
  '--stacks',
  '--lineup',
  '--styles',
] as const;
type ValueOption = (typeof VALUE_OPTIONS)[number];

const error = (message: string): ParsedArgs => ({ kind: 'error', message });
/** CLI name → preset (A-3). */
const LINE_UPS: Readonly<Record<string, LineUpPreset>> = {
  mixed: 'Mixed',
  tough: 'Tough',
  soft: 'Soft',
};
/** --styles slug → style. */
const STYLE_SLUGS: Readonly<Record<string, StyleName>> = {
  tag: 'TAG',
  'calling-station': 'Calling station',
  maniac: 'Maniac',
  rock: 'Rock',
};
const styleSlug = (style: StyleName): string =>
  Object.keys(STYLE_SLUGS).find((slug) => STYLE_SLUGS[slug] === style) as string;
const SIZE_ERROR = 'Error: --size must be a whole number from 2 to 10.';
const STYLES_LIST_ERROR =
  'Error: --styles is only valid with a --lineup preset, not a per-seat list.';
const listError = (size: number): string =>
  `Error: --lineup with one style per seat needs exactly ${size} styles for --size ${size}, comma-separated, each tag, calling-station, maniac or rock, starting with tag for seat 1 (the user).`;
const STYLES_ONLY_ERROR = 'Error: --styles is only valid with --replay-code and --lineup.';
const STYLES_ERROR =
  'Error: --styles must list tag, calling-station, maniac or rock for each seat from 2 to the table size.';
const LEVEL_ERROR = `Error: --level must be a whole number from 1 to ${SIT_AND_GO_LEVELS.length}.`;
const STACKS_ERROR =
  'Error: --stacks must be one whole number per seat (0 for an empty seat), at least two above 0, totalling at most 9007199254740991.';

/** The stacks in `text` if valid for `size` seats (strict digits and commas, bounded), else undefined. */
function parseStacks(text: string, size: number): number[] | undefined {
  if (!/^[0-9]+(,[0-9]+)*$/.test(text)) return undefined;
  const stacks = text.split(',').map(Number);
  const total = stacks.reduce((sum, stack) => sum + stack, 0);
  const ok =
    stacks.length === size &&
    stacks.every((stack) => stack <= Number.MAX_SAFE_INTEGER) &&
    stacks.filter((stack) => stack > 0).length >= 2 &&
    total <= Number.MAX_SAFE_INTEGER;
  return ok ? stacks : undefined;
}

/** The styles of seats 2..size if `text` lists one valid token per seat starting with tag, else undefined. */
function parseSeatList(text: string, size: number): StyleName[] | undefined {
  const tokens = text.split(',');
  // hasOwn: a prototype key such as 'toString' is not a token.
  const ok =
    tokens.length === size &&
    tokens[0] === 'tag' &&
    tokens.every((token) => Object.hasOwn(STYLE_SLUGS, token));
  return ok ? tokens.slice(1).map((token) => STYLE_SLUGS[token] as StyleName) : undefined;
}

export function parseArgs(argv: readonly string[]): ParsedArgs {
  const values = new Map<ValueOption, string>();
  let help = false;
  let checkStyles = false;
  let checkAdvice = false;
  let checkRiverCalls = false;
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i] as string;
    if (name === '--help') {
      if (help) return error('Error: --help given more than once.');
      help = true;
      continue;
    }
    if (name === '--check-styles') {
      if (checkStyles) return error('Error: --check-styles given more than once.');
      checkStyles = true;
      continue;
    }
    if (name === '--check-advice') {
      if (checkAdvice) return error('Error: --check-advice given more than once.');
      checkAdvice = true;
      continue;
    }
    if (name === '--check-river-calls') {
      if (checkRiverCalls) return error('Error: --check-river-calls given more than once.');
      checkRiverCalls = true;
      continue;
    }
    const option = VALUE_OPTIONS.find((o) => o === name);
    if (option === undefined) return error('Error: unknown option.');
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) {
      return error(`Error: ${option} needs a value.`);
    }
    if (values.has(option)) return error(`Error: ${option} given more than once.`);
    values.set(option, value);
    i++;
  }
  if (help) {
    return values.size > 0 || checkStyles || checkAdvice || checkRiverCalls
      ? error('Error: --help cannot be combined with other options.')
      : { kind: 'help' };
  }
  /** `fallback` if `option` is absent; its value if plain decimal digits within min..max; else undefined. */
  const whole = (option: ValueOption, fallback: number, min: number, max: number) => {
    const text = values.get(option);
    if (text === undefined) return fallback;
    const value = /^[0-9]+$/.test(text) ? Number(text) : NaN;
    return value >= min && value <= max ? value : undefined;
  };

  const game = values.get('--game') ?? 'cash';
  if (game !== 'cash' && game !== 'sng') return error('Error: --game must be cash or sng.');
  const lineUpText = values.get('--lineup');
  // A-1: a comma or a lone style token makes a per-seat list.
  const listText =
    lineUpText !== undefined && (lineUpText.includes(',') || Object.hasOwn(STYLE_SLUGS, lineUpText))
      ? lineUpText
      : undefined;
  // hasOwn: a prototype key such as 'toString' is not a line-up.
  const lineUp =
    lineUpText !== undefined && listText === undefined && Object.hasOwn(LINE_UPS, lineUpText)
      ? LINE_UPS[lineUpText]
      : undefined;
  if (lineUpText !== undefined && listText === undefined && lineUp === undefined) {
    return error('Error: --lineup must be mixed, tough or soft.');
  }
  if (listText !== undefined && values.has('--styles')) return error(STYLES_LIST_ERROR);
  const size = whole('--size', 6, 2, 10);
  /** `{lineUp}` or `{seatStyles}` for a valid --lineup at `n` seats, {} without one, undefined for a bad list. */
  const lineUpFields = (n: number) => {
    if (listText === undefined) return lineUp === undefined ? {} : { lineUp };
    const seatStyles = parseSeatList(listText, n);
    return seatStyles === undefined ? undefined : { seatStyles };
  };
  const replayCode = values.get('--replay-code');
  if (replayCode !== undefined) {
    if (checkStyles) return error('Error: --check-styles is only valid without --replay-code.');
    if (checkAdvice) return error('Error: --check-advice is only valid without --replay-code.');
    if (checkRiverCalls) {
      return error('Error: --check-river-calls is only valid without --replay-code.');
    }
    if (values.has('--hands') || values.has('--seed')) {
      return error('Error: --replay-code cannot be combined with --hands or --seed.');
    }
    if (!isReplayCode(replayCode)) {
      return error(
        'Error: --replay-code must be 32 lowercase hex characters (0-9, a-f), not all zeros.',
      );
    }
    if (size === undefined) return error(SIZE_ERROR);
    const withLineUp = lineUpFields(size);
    if (withLineUp === undefined) return error(listError(size));
    const button = whole('--button', 1, 1, size);
    if (button === undefined) {
      return error('Error: --button must be a seat number from 1 to the table size.');
    }
    const stacksText = values.get('--stacks');
    const stacks =
      stacksText === undefined
        ? Array.from({ length: size }, () => GAMES[game].startingStack)
        : parseStacks(stacksText, size);
    if (stacks === undefined) return error(STACKS_ERROR);
    if (stacks[button - 1] === 0) return error('Error: --button must be a seat with chips.');
    let withLevel = {};
    if (values.has('--level')) {
      if (game !== 'sng') return error('Error: --level is only valid with --game sng.');
      const level = whole('--level', 1, 1, SIT_AND_GO_LEVELS.length);
      if (level === undefined) return error(LEVEL_ERROR);
      withLevel = { level };
    }
    const stylesText = values.get('--styles');
    if (stylesText === undefined) {
      return {
        kind: 'replay',
        replayCode,
        size,
        button,
        game,
        ...withLevel,
        stacks,
        ...withLineUp,
      };
    }
    if (lineUp === undefined) return error(STYLES_ONLY_ERROR);
    const slugs = stylesText.split(',');
    if (slugs.length !== size - 1 || !slugs.every((slug) => Object.hasOwn(STYLE_SLUGS, slug))) {
      return error(STYLES_ERROR);
    }
    const styles = slugs.map((slug) => STYLE_SLUGS[slug] as StyleName);
    return { kind: 'replay', replayCode, size, button, game, ...withLevel, stacks, lineUp, styles };
  }
  if (values.has('--level')) return error('Error: --level is only valid with --replay-code.');
  if (values.has('--styles')) return error(STYLES_ONLY_ERROR);
  if (values.has('--button')) return error('Error: --button is only valid with --replay-code.');
  if (values.has('--stacks')) return error('Error: --stacks is only valid with --replay-code.');
  const hands = whole('--hands', 10_000, 1, 1_000_000_000);
  if (hands === undefined) {
    return error('Error: --hands must be a whole number from 1 to 1000000000.');
  }
  const seed = whole('--seed', 42, 0, Number.MAX_SAFE_INTEGER);
  if (seed === undefined) {
    return error('Error: --seed must be a whole number from 0 to 9007199254740991.');
  }
  if (size === undefined) return error(SIZE_ERROR);
  const withLineUp = lineUpFields(size);
  if (withLineUp === undefined) return error(listError(size));
  if (checkRiverCalls && lineUpText === undefined) {
    return error(
      'Error: --check-river-calls needs --lineup (seat 1 follows the advice, seats 2 and up are bots).',
    );
  }
  const run = { kind: 'run', options: { hands, seed, size, game, ...withLineUp } } as const;
  return {
    ...run,
    ...(checkStyles ? { checkStyles } : {}),
    ...(checkAdvice ? { checkAdvice } : {}),
    ...(checkRiverCalls ? { checkRiverCalls } : {}),
  };
}

/** `header` (whole lines) followed by the summary lines, then the violation block when there are
 *  violations. Replay mode has already printed the hand, so its block has no Replay line or hand.
 *  `lineUp` is the CLI line-up name, appended to the Replay line. `replaced` (a --lineup cash run's
 *  replacement count) adds a `Bots replaced:` line after the violation count. `checks` (whole lines) follows
 *  the summary lines, before the violation block. */
export function formatReport(
  header: string,
  summary: PlaytestSummary,
  mode: 'run' | 'replay' = 'run',
  lineUp?: string,
  replaced?: number,
  checks = '',
): string {
  return (
    header +
    [
      `Hands played: ${summary.handsPlayed}`,
      `Ended by fold: ${summary.foldOuts}`,
      `Ended at showdown: ${summary.showdowns}`,
      `Player actions: ${summary.playerActions}`,
      `Streets capped at 4 bets: ${summary.cappedStreets}`,
      `Largest pot: $${summary.largestPot}`,
      `First replay code: ${summary.firstReplayCode}`,
      `Last replay code: ${summary.lastReplayCode}`,
      `Invariant violations: ${summary.violations}`,
      ...(replaced === undefined ? [] : [`Bots replaced: ${replaced}`]),
    ]
      .map((line) => `${line}\n`)
      .join('') +
    checks +
    (summary.firstViolation !== null
      ? violationBlock(summary.firstViolation, summary.violationCounts, mode, lineUp)
      : '')
  );
}

/** ` --game sng` for sng, then ` --stacks a,b,…` if any seat differs from the game's starting stack (A-7). */
function gameSuffix(game: GameType, stacks: readonly number[]): string {
  const changed = stacks.some((stack) => stack !== GAMES[game].startingStack);
  return (game === 'sng' ? ' --game sng' : '') + (changed ? ` --stacks ${stacks.join(',')}` : '');
}

const levelOption = (level: number | undefined): string =>
  level === undefined ? '' : ` --level ${level}`;

const lineUpOption = (lineUp: string | undefined): string =>
  lineUp === undefined ? '' : ` --lineup ${lineUp}`;

const stylesOption = (seats: readonly LineUpSeat[]): string =>
  ` --styles ${seats
    .slice(1)
    .map((s) => styleSlug(s.style as StyleName))
    .join(',')}`;

function violationBlock(
  hand: PlayedHand,
  counts: PlaytestSummary['violationCounts'],
  mode: 'run' | 'replay',
  lineUp: string | undefined,
): string {
  const { violation, record, dealViolations } = hand;
  const ids = [
    ...INVARIANTS,
    ...Object.keys(counts).filter((id) => !INVARIANTS.some((i) => i === id)),
  ];
  const where =
    violation === null
      ? 'at the deal'
      : `player action ${violation.actionNumber} (${describeAction(violation.action)})`;
  const lines = [
    `Violations by invariant: ${ids.map((id) => `${id} ${counts[id] ?? 0}`).join(', ')}`,
    `First violation: hand ${hand.number}, ${where}`,
    ...[...dealViolations, ...(violation?.violations ?? [])].map(
      (v) => `Violation: ${v.invariant}: ${v.message}`,
    ),
  ];
  if (mode === 'replay') return lines.map((line) => `${line}\n`).join('');
  lines.push(
    `Replay: npm run playtest -- --replay-code ${record.replayCode} --size ${record.size} --button ${record.button}` +
      gameSuffix(record.game, recordStacks(record)) +
      lineUpOption(lineUp) +
      levelOption(record.level),
  );
  return lines.map((line) => `${line}\n`).join('') + formatHand(hand);
}

const STREETS = ['Preflop', 'Flop', 'Turn', 'River'] as const;

function actionText(record: ActionRecord): string {
  if (record.type === 'small-blind')
    return `seat ${record.seat} posts small blind $${record.added}`;
  if (record.type === 'big-blind') return `seat ${record.seat} posts big blind $${record.added}`;
  return describeAction(toAction(record));
}

export function formatHand(hand: PlayedHand): string {
  const { final, record } = hand;
  const cards = (list: readonly number[]) => list.map(formatCard).join(' ');
  const lines = [
    `Hand ${hand.number}: replay code ${record.replayCode}, button seat ${final.button}`,
  ];
  for (const player of final.players) {
    lines.push(`Seat ${player.seat} ($${player.startingStack}): ${cards(player.holeCards)}`);
  }
  lines.push(`Board: ${final.board.length === 0 ? 'none' : cards(final.board)}`);
  for (const label of STREETS) {
    const onStreet = final.actions.filter((a) => a.street === label.toLowerCase());
    if (onStreet.length > 0) lines.push(`${label}: ${onStreet.map(actionText).join(', ')}`);
  }
  const result = final.result;
  lines.push(
    result === null
      ? 'Result: abandoned (invariant violation)'
      : `Result: ${result.awards
          .flatMap((award) => award.winners)
          .map((w) => `seat ${w.seat} wins $${w.amount}`)
          .join(', ')}`,
  );
  return lines.map((line) => `${line}\n`).join('');
}

function tableLine(size: number, game: GameType): string {
  const { stakes, startingStack } = GAMES[game];
  const { smallBlind, bigBlind, smallBet, bigBet } = stakes;
  if (game === 'cash') {
    return `Table: ${size} players, cash $${smallBet}/$${bigBet}, stacks carry over, a busted seat rebuys for $${startingStack}\n`;
  }
  return `Table: ${size} players, sit-and-go ${smallBet}/${bigBet} (blinds ${smallBlind}/${bigBlind}), ${startingStack} chips each, busted seats sit out, a new sit-and-go starts when one player has all the chips\n`;
}

/** The Line-up line for `seats`. */
function lineUpLines(seats: readonly LineUpSeat[], name: string): string {
  const bots = seats
    .filter((s) => s.kind === 'bot')
    .map((s) => `, seat ${s.seat} ${String(s.name)} (${String(s.style)})`);
  return `Line-up: ${name}, seat 1 plays the user${bots.join('')}\n`;
}

/** Returns the exit code: 0 clean, 1 violations (advice mismatches included), a failed --check-styles or
 *  --check-river-calls or a sit-and-go structure problem, 2 usage
 *  error. Writes everything through io. seams, bands and advise are test seams; the entry never passes them. */
export function main(
  argv: readonly string[],
  io: CliIo,
  seams: PlaytestSeams = {},
  bands: StyleBandTable = STYLE_BANDS,
  advise: AdviseFn = userAdvice,
): number {
  const parsed = parseArgs(argv);
  if (parsed.kind === 'error') {
    io.err(`${parsed.message}\n${USAGE}`);
    return 2;
  }
  if (parsed.kind === 'help') {
    io.out(USAGE);
    return 0;
  }
  const preset = parsed.kind === 'run' ? parsed.options.lineUp : parsed.lineUp;
  const seatStyles = parsed.kind === 'run' ? parsed.options.seatStyles : parsed.seatStyles;
  // A-3: a per-seat list is echoed as its own text.
  const lineUpName =
    seatStyles === undefined
      ? preset?.toLowerCase()
      : ['tag', ...seatStyles.map(styleSlug)].join(',');
  const option = lineUpOption(lineUpName);
  /** The line-up's seats at `size`, with `styles` (seats 2..size) when given. */
  const seatsAt = (size: number, styles?: readonly StyleName[]) =>
    seatStyles !== undefined
      ? seatStyleList(seatStyles)
      : seatLineUp(preset as LineUpPreset, size, 1).map((s, i) =>
          styles === undefined || i === 0 ? s : { ...s, style: styles[i - 1] as StyleName },
        );
  const table = (size: number, game: GameType, styles?: readonly StyleName[]) =>
    tableLine(size, game) +
    (lineUpName === undefined ? '' : lineUpLines(seatsAt(size, styles), lineUpName));
  let header = 'TLH Trainer playtest\n';
  let summary: PlaytestSummary;
  let replaced: number | undefined;
  let stylesPassed = true;
  let sngLines = '';
  let sngProblems = 0;
  let riverCallsPassed = true;
  if (parsed.kind === 'run') {
    const { hands, seed, size, game } = parsed.options;
    const checking = parsed.checkStyles === true;
    const checkingAdvice = parsed.checkAdvice === true;
    const riverCalls = parsed.checkRiverCalls === true ? new RiverCallCheck(advise) : undefined;
    const sng = game === 'sng' ? ' --game sng' : '';
    const checkOption =
      (riverCalls !== undefined ? ' --check-river-calls' : '') +
      (checking ? ' --check-styles' : '') +
      (checkingAdvice ? ' --check-advice' : '');
    header += `Options: --hands ${hands} --seed ${seed} --size ${size}${sng}${option}${checkOption}\n${table(size, game)}`;
    const bots = new BotResults(game);
    const styles = new StyleCheck(checking);
    const advice = new AdviceCheck(advise);
    const sngCheck = new SitAndGoCheck();
    const bluffs = new BluffCheck();
    const audit = new BluffAudit();
    advice.startHand(1, handReplayCode(seed, 1, game));
    const hooks = [
      ...(checking ? [styles.onAction] : []),
      ...(checkingAdvice ? [advice.onAction] : []),
    ];
    let count = 0;
    summary = runPlaytest(
      riverCalls === undefined
        ? parsed.options
        : { ...parsed.options, userPolicy: riverCalls.userPolicy },
      (hand) => {
        bots.add(hand);
        styles.add(hand);
        bluffs.add(hand);
        if (checking) audit.add(hand);
        sngCheck.add(hand);
        if (checkingAdvice) {
          advice.add(hand);
          advice.startHand(hand.number + 1, handReplayCode(seed, hand.number + 1, game));
        }
        riverCalls?.add(hand);
        count += hand.replaced?.length ?? 0;
      },
      {
        ...(hooks.length > 0
          ? { ...seams, onAction: composeChecks(seams.onAction ?? checkStep, ...hooks) }
          : seams),
        onBet: (record) => {
          seams.onBet?.(record);
          bluffs.onBet(record);
          if (checking) audit.onBet(record);
        },
      },
    );
    if (lineUpName !== undefined && game === 'cash') replaced = count;
    if (game === 'sng') {
      const tally = sngCheck.tally();
      sngLines = formatSitAndGoLines(tally);
      sngProblems = tally.problems;
    }
    // REQ-111.1 defines TAG's bluff bands on an all-TAG 6-max cash run only, REQ-111.3 the Maniac's on a Mixed
    // 6-max cash run only (TASK-16.7 A-1, TASK-16.8 A-1).
    const judgedRun = checking && size === 6 && game === 'cash';
    const judged: JudgedBluffBands =
      judgedRun && lineUpName === undefined
        ? new Map([['TAG', { ...bands.TAG, pureBluffProfit: true }]])
        : judgedRun && lineUpName === 'mixed'
          ? new Map([['Maniac', bands.Maniac]])
          : new Map();
    const auditLines = bluffAuditLines(audit);
    const styleReport = formatStyleReport(
      styles.counts(),
      styles.mixed(),
      checking,
      bands,
      [
        ...judgeBluffBands(bluffs.tallies(), judged),
        ...judgePureBluffProfit(bluffs.tallies(), judged),
        ...judgeForbiddenBluffs(bluffs.tallies()),
        ...judgeForbiddenBluffs(bluffs.tallies(), NO_BLUFFS),
        ...(checking ? auditLines.violations : []),
      ],
      [...bluffLimitLines(bluffs.tallies()), ...(checking ? [auditLines.summary] : [])],
    );
    stylesPassed = styleReport.passed;
    header += formatBluffReport(bluffs.tallies(), judged);
    header += styleReport.text;
    header += formatBotResults(bots.rows(), game);
    if (checkingAdvice) {
      header += `Advice check: ${advice.decisions} decision points, ${advice.mismatches} mismatches\n`;
      const first = advice.firstMismatch;
      if (first !== null) {
        header += `First advice mismatch: hand ${first.handNumber}, replay code ${first.replayCode}, player action ${first.actionNumber} (${describeAction(first.action)}), ${first.path} differs\n`;
      }
    }
    if (riverCalls !== undefined) {
      const report = formatRiverCallReport(riverCalls.summary());
      header += report.text;
      riverCallsPassed = report.passed;
    }
  } else {
    const { replayCode, size, button, game, level, stacks, styles } = parsed;
    const seats = lineUpName === undefined ? undefined : seatsAt(size, styles);
    const handSeams =
      seats === undefined || seams.makePolicy !== undefined
        ? seams
        : { ...seams, makePolicy: seatStylesPolicyFactory(seats) };
    const hand = playHand(replayCode, size, button, 1, handSeams, { game, level, stacks });
    const stylesEcho = seats === undefined || styles === undefined ? '' : stylesOption(seats);
    header += `Options: --replay-code ${replayCode} --size ${size} --button ${button}${gameSuffix(game, stacks)}${option}${stylesEcho}${levelOption(level)}\n`;
    header += table(size, game, styles) + formatHand(hand);
    summary = summarize([hand]);
  }
  io.out(formatReport(header, summary, parsed.kind, lineUpName, replaced, sngLines));
  return summary.violations > 0 || !stylesPassed || sngProblems > 0 || !riverCallsPassed ? 1 : 0;
}
