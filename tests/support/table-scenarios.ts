// Scripted table states shared by the Vitest tests and the e2e scene harness (no test-runner imports).
import type { ObservedOpponent } from '../../src/advice/ranges';
import { parseCard, type Card } from '../../src/engine/cards';
import { replayCodeFromWords } from '../../src/engine/deck';
import {
  applyAction,
  createHand,
  legalActions,
  type Action,
  type HandState,
  type SeatNumber,
  type Stakes,
} from '../../src/engine/hand';
import type { PlayerView } from '../../src/engine/player-view';
import { sitAndGoStakes } from '../../src/engine/sit-and-go';
import { EMPTY_STYLE_COUNTS, type StyleCounts } from '../../src/stats/style-stats';
import { handResultView, type HandResultView } from '../../src/table/hand-result';
import { hintedAt, NO_HINT, toggleHint } from '../../src/table/hint';
import {
  DEFAULT_SESSION_CONFIG,
  SIT_AND_GO_LEVEL_1,
  USER_SEAT,
  applyUserAction,
  configForPlayers,
  dealHand,
  initialBotIds,
  nextHand,
  nextStep,
  resolveSessionConfig,
  seatSession,
  stakesFor,
  stepBot,
  type BotStyle,
  type CashSessionConfig,
  type SessionConfig,
  type SessionSeat,
  type TableState,
} from '../../src/table/session';

/** 9e3779b9 00000001 00000002 00000003, the pinned replay code of the e2e specs. */
export const SCENARIO_CODE = replayCodeFromWords([0x9e3779b9, 1, 2, 3]);

const STYLES: Partial<Record<number, BotStyle>> = { 2: 'Calling station', 3: 'Maniac', 4: 'Rock' };

/** The Table storyboard's line-up: Ben Calling station, Cal Maniac, Dee Rock, Ava and Eli TAG. */
export const STORYBOARD_CONFIG: CashSessionConfig = {
  ...DEFAULT_SESSION_CONFIG,
  seats: DEFAULT_SESSION_CONFIG.seats.map((s): SessionSeat =>
    s.kind === 'bot' ? { ...s, style: STYLES[s.seat] ?? 'TAG' } : s,
  ),
};
const STAKES = stakesFor(STORYBOARD_CONFIG.stake);
const STACKS = [214, 158, 305, 198, 192, 229].map((stack, i) => ({ seat: i + 1, stack }));

/** Seat 5 gets A♥ 9♠; the board runs K♠ 9♦ 4♣, 2♥, 7♣; every other card in ascending order. */
function storyboardDeck(): Card[] {
  const fixed = new Map<number, Card>(
    (
      [
        [4, 'Ah'],
        [10, '9s'],
        [13, 'Ks'],
        [14, '9d'],
        [15, '4c'],
        [17, '2h'],
        [19, '7c'],
      ] as const
    ).map(([index, text]) => [index, parseCard(text)]),
  );
  const taken = new Set(fixed.values());
  const rest = Array.from({ length: 52 }, (_, card) => card).filter((card) => !taken.has(card));
  return Array.from({ length: 52 }, (_, index) => fixed.get(index) ?? (rest.shift() as Card));
}

/** Applies each `seat:type` move in turn, e.g. '3:fold 4:call'; throws unless that seat is to act. */
export function play(hand: HandState, moves: string): HandState {
  let state = hand;
  for (const move of moves.split(' ')) {
    const [seat, type] = move.split(':');
    if (state.toAct !== Number(seat)) throw new Error(`Seat ${state.toAct} is to act, not ${seat}`);
    const action = legalActions(state).find((a) => a.type === type);
    if (action === undefined) throw new Error(`Seat ${seat} cannot ${type}`);
    const applied = applyAction(state, action);
    if (!applied.ok) throw new Error(applied.error.message);
    state = applied.state;
  }
  return state;
}

function tableAt(hand: HandState): TableState {
  return {
    config: STORYBOARD_CONFIG,
    stakes: STAKES,
    seats: STORYBOARD_CONFIG.seats,
    stacks: STACKS,
    hand,
    replayCode: SCENARIO_CODE,
    userDecisions: [],
    handNumber: 133,
    button: 6,
    nextBotName: 0,
    botIds: initialBotIds(STORYBOARD_CONFIG.seats),
    nextBotId: 6,
    rebuys: 0,
  };
}

/** Moves of the storyboard hand, one entry per named state, with the seat to act afterwards. */
const STEPS = [
  { name: 'PREFLOP', moves: '3:fold 4:fold 5:raise', toAct: 6 },
  { name: 'FLOP_BET', moves: '6:call 1:fold 2:call 2:bet', toAct: 5 },
  { name: 'TURN_BET', moves: '5:call 6:call 2:check 5:bet', toAct: 6 },
  { name: 'RIVER', moves: '6:fold 2:call 2:check', toAct: 5 },
  { name: 'SHOWDOWN', moves: '5:check', toAct: null },
] as const;
type StateName = (typeof STEPS)[number]['name'];

/** Seat 5's moves go through applyUserAction with `observed` as each decision's snapshot (no hint), so the
 *  states after a user move carry userDecisions; every other move goes through play. */
function buildStoryboard(observed?: readonly ObservedOpponent[]): {
  named: Record<StateName, TableState>;
  history: TableState[];
} {
  let table = tableAt(
    createHand({ stakes: STAKES, seats: STACKS, button: 6, deck: storyboardDeck() }),
  );
  const history = [table];
  const named = {} as Record<StateName, TableState>;
  for (const step of STEPS) {
    for (const move of step.moves.split(' ')) {
      table = playMove(table, move, observed);
      history.push(table);
    }
    const hand = table.hand as HandState;
    if (hand.toAct !== step.toAct) throw new Error(`${step.name}: seat ${hand.toAct} is to act`);
    named[step.name] = table;
  }
  return { named, history };
}

/** One `seat:type` move: the user's (seat 5) through applyUserAction with `observed`, any other through play. */
function playMove(
  table: TableState,
  move: string,
  observed?: readonly ObservedOpponent[],
): TableState {
  const hand = table.hand as HandState;
  const [seat, type] = move.split(':');
  if (Number(seat) !== USER_SEAT) return { ...table, hand: play(hand, move) };
  if (hand.toAct !== USER_SEAT) throw new Error(`Seat ${hand.toAct} is to act, not ${seat}`);
  const action = legalActions(hand).find((a) => a.type === type);
  if (action === undefined) throw new Error(`Seat ${seat} cannot ${type}`);
  return applyUserAction(table, action, observed);
}

const STORYBOARD = buildStoryboard();
export const { PREFLOP, FLOP_BET, TURN_BET, RIVER, SHOWDOWN } = STORYBOARD.named;
/** Every state of the storyboard hand from the blinds to SHOWDOWN, one per move. */
export const STORYBOARD_HISTORY: readonly TableState[] = STORYBOARD.history;

/** The storyboard SHOWDOWN state with `observed` as the snapshot of every user decision. */
export function storyboardShowdown(observed?: readonly ObservedOpponent[]): TableState {
  return buildStoryboard(observed).named.SHOWDOWN;
}

/** The storyboard's preflop decision: 3 and 4 fold, the user (seat 5, CO, A♥ 9♠) is to act in an unopened pot. */
export const PREFLOP_DECISION = STORYBOARD_HISTORY[2] as TableState;
/** The storyboard's turn decision: Ben (seat 2) checks the turn to the user. */
export const TURN_DECISION = STORYBOARD_HISTORY[10] as TableState;

/** Observed counts of `handsDealt` hands with `voluntary` VPIP and `preflopRaised` PFR hands (other counts 0). */
export function observedStyle(
  handsDealt: number,
  voluntary: number,
  preflopRaised: number,
): StyleCounts {
  return { ...EMPTY_STYLE_COUNTS, handsDealt, voluntary, preflopRaised };
}

/** Ten seats (user seat 5), pinned deal: every seat calls or checks preflop, then the flop is checked to the
 *  user, so nine opponents are live. */
export const TEN_SEAT_FLOP: TableState = ((): TableState => {
  let table = dealHand(seatSession(configForPlayers(DEFAULT_SESSION_CONFIG, 10)), SCENARIO_CODE);
  const user = table.config.userSeat;
  for (;;) {
    const hand = table.hand as HandState;
    if (hand.street === 'flop' && hand.toAct === user) return table;
    const legal = legalActions(hand);
    const action = legal.find((a) => a.type === 'check') ?? legal.find((a) => a.type === 'call');
    if (action === undefined) throw new Error('TEN_SEAT_FLOP: no check or call');
    const applied = applyAction(hand, action);
    if (!applied.ok) throw new Error(applied.error.message);
    table = { ...table, hand: applied.state };
  }
})();

/** Calls or checks every seat to the end of `table`'s hand; the user's moves go through applyUserAction and are
 *  recorded without a snapshot. `name` labels the error. */
function checkDown(table: TableState, name: string): TableState {
  let state = table;
  for (;;) {
    const hand = state.hand as HandState;
    if (hand.result !== null) return state;
    const legal = legalActions(hand);
    const action = legal.find((a) => a.type === 'check') ?? legal.find((a) => a.type === 'call');
    if (action === undefined) throw new Error(`${name}: no check or call`);
    if (hand.toAct === state.config.userSeat) {
      state = applyUserAction(state, action);
      continue;
    }
    const applied = applyAction(hand, action);
    if (!applied.ok) throw new Error(applied.error.message);
    state = { ...state, hand: applied.state };
  }
}

/** Ten seats (user seat 5), pinned deal: every seat calls or checks on every street to a showdown; the user's
 *  four decisions (preflop call, then flop, turn and river checks) are recorded without a snapshot. */
export const TEN_SEAT_SHOWDOWN: TableState = checkDown(
  dealHand(seatSession(configForPlayers(DEFAULT_SESSION_CONFIG, 10)), SCENARIO_CODE),
  'TEN_SEAT_SHOWDOWN',
);

/** Six seats with the user at seat 1 (the small blind, as button is 6); bots TAG. */
export const SEAT_1_CONFIG: SessionConfig = resolveSessionConfig({
  seats: ['You', 'Ben', 'Cal', 'Dee', 'Ava', 'Eli'].map((name, i): SessionSeat =>
    i === 0
      ? { seat: 1, name, kind: 'user', style: null }
      : { seat: i + 1, name, kind: 'bot', style: 'TAG' },
  ),
  userSeat: 1,
  button: 6,
});

/** The seat-1 session just after the deal (seat 3 to act). */
export const SEAT_1_DEALT: TableState = dealHand(seatSession(SEAT_1_CONFIG), SCENARIO_CODE);

/** The given deck indexes hold the given cards; every other index gets the rest in ascending card order. */
export function fixedDeck(fixed: Readonly<Record<number, string>>): Card[] {
  const placed = new Map(
    Object.entries(fixed).map(([index, text]) => [Number(index), parseCard(text)]),
  );
  const taken = new Set(placed.values());
  const rest = Array.from({ length: 52 }, (_, card) => card).filter((card) => !taken.has(card));
  return Array.from({ length: 52 }, (_, index) => placed.get(index) ?? (rest.shift() as Card));
}

/**
 * `players` seats (configForPlayers: user at seat 5 or less, button the seat after) at their starting stack (or
 * `stacks[seat]`), dealt from fixedDeck(fixed), played through the bots' opening `moves` and then checked down.
 * Throws unless the result has `rows` Pot winners, Winners and Shown hands items.
 */
function checkdownTable(
  name: string,
  players: number,
  fixed: Readonly<Record<number, string>>,
  rows: { readonly pots: number; readonly winners: number; readonly shown: number },
  stacks: Readonly<Record<number, number>> = {},
  moves = '',
): TableState {
  const session = seatSession(configForPlayers(DEFAULT_SESSION_CONFIG, players));
  const seats = session.stacks.map(({ seat, stack }) => ({ seat, stack: stacks[seat] ?? stack }));
  const hand = createHand({
    stakes: session.stakes,
    seats,
    button: session.button,
    deck: fixedDeck(fixed),
  });
  const table = checkDown(
    {
      ...session,
      stacks: seats,
      hand: moves === '' ? hand : play(hand, moves),
      replayCode: SCENARIO_CODE,
    },
    name,
  );
  const result = handResultView(table) as HandResultView;
  const counted = {
    pots: result.pots?.length ?? 0,
    winners: result.winners.length,
    shown: result.shown.length,
  };
  if (JSON.stringify(counted) !== JSON.stringify(rows)) {
    throw new Error(`${name}: rows ${JSON.stringify(counted)}`);
  }
  return table;
}

/** Ten seats checked down on 7c 8d 9h Tc Js: the first eight in showdown order show the board straight, You
 *  (seat 5, ninth) win with Qd (queen-high straight) and the button mucks. 1 winner and 8 shown hands. */
export const TEN_SEAT_NINE_ROWS: TableState = checkdownTable(
  'TEN_SEAT_NINE_ROWS',
  10,
  { 8: 'Qd', 21: '7c', 22: '8d', 23: '9h', 25: 'Tc', 27: 'Js' },
  { pots: 0, winners: 1, shown: 8 },
);

/** TEN_SEAT_NINE_ROWS at nine seats: You (seat 5, eighth in showdown order) win; 1 winner and 7 shown hands. */
export const NINE_SEAT_EIGHT_ROWS: TableState = checkdownTable(
  'NINE_SEAT_EIGHT_ROWS',
  9,
  { 7: 'Qd', 19: '7c', 20: '8d', 21: '9h', 23: 'Tc', 25: 'Js' },
  { pots: 0, winners: 1, shown: 7 },
);

/** Ten seats: Hal (seat 9, $6) is all-in preflop for less than seat 10's raise to $10, which everyone calls;
 *  checked down on 8c Jd Qh Ks 9c. Hal's set of kings wins the $60 main pot, You (seat 5, aces) the $36 side
 *  pot, and Fay (seat 7) shows queens; the rest muck. */
export const TEN_SEAT_SIDE_POT: TableState = checkdownTable(
  'TEN_SEAT_SIDE_POT',
  10,
  {
    0: 'Qc',
    2: 'Kd',
    12: 'Kh',
    8: 'Ac',
    18: 'Ad',
    21: '8c',
    22: 'Jd',
    23: 'Qh',
    25: 'Ks',
    27: '9c',
  },
  { pots: 2, winners: 2, shown: 1 },
  { 9: 6 },
  '9:raise 10:raise',
);

/** Default six seats at $160, button 6, hand 1, dealt from fixedDeck(fixed) and played through `moves`; the
 *  user's moves are recorded as decisions, as in a live session. */
function defaultTableAfter(fixed: Readonly<Record<number, string>>, moves: string): TableState {
  return userTableAfter(fixed, moves);
}

/** Ben (seat 2, Kd 7c) wins the $122 pot at showdown with a pair of kings over You (Ah 9s). */
export const KINGS_SHOWDOWN: TableState = defaultTableAfter(
  { 1: 'Kd', 7: '7c', 4: 'Ah', 10: '9s', 13: 'Ks', 14: '9d', 15: '4c', 17: '2h', 19: '6s' },
  '3:fold 4:fold 5:raise 6:fold 1:fold 2:raise 5:call 2:bet 5:raise 2:call 2:bet 5:raise 2:call 2:bet 5:raise 2:raise 5:call',
);

/** KINGS_SHOWDOWN (or `table`, a finished hand) with its final stacks replaced by `stacks` (ascending seat order). */
export function withFinalStacks(stacks: number[], table: TableState = KINGS_SHOWDOWN): TableState {
  const hand = table.hand as HandState;
  return {
    ...table,
    hand: { ...hand, players: hand.players.map((p, i) => ({ ...p, stack: stacks[i] as number })) },
  };
}

/** Everyone folds to Ava's (seat 1, 2c 3h) $4 flop bet: she wins $12 uncontested ($4 bet returned). */
export const AVA_UNCONTESTED: TableState = defaultTableAfter(
  {},
  '3:fold 4:fold 5:call 6:fold 1:call 2:check 1:bet 2:fold 5:fold',
);

const AVA_TURN_FOLD_OUT_MOVES =
  '3:fold 4:fold 5:call 6:fold 1:call 2:check 1:check 2:check 5:check 1:bet 2:fold 5:fold';

/** Everyone folds to Ava's (seat 1) $8 turn bet: she wins the $12 pot ($8 bet returned), one state per move. */
export const AVA_TURN_FOLD_OUT_HISTORY: readonly TableState[] = AVA_TURN_FOLD_OUT_MOVES.split(
  ' ',
).map((_, i, moves) => defaultTableAfter({}, moves.slice(0, i + 1).join(' ')));
export const AVA_TURN_FOLD_OUT = AVA_TURN_FOLD_OUT_HISTORY.at(-1) as TableState;

/** Calls every seat in turn until the big blind holds the option (check or raise), so every seat has the big
 *  blind in. */
function limpedToBigBlind(dealt: TableState): TableState {
  let table = dealt;
  for (;;) {
    const hand = table.hand as HandState;
    const call = legalActions(hand).find((a) => a.type === 'call');
    if (call === undefined) return table;
    const applied = applyAction(hand, call);
    if (!applied.ok) throw new Error(applied.error.message);
    table = { ...table, hand: applied.state };
  }
}

/** Default six seats, pinned deal: every seat limps for $4 and the big blind (Ben, seat 2) is to act. */
export const SIX_SEAT_LIMPED: TableState = limpedToBigBlind(dealHand(seatSession(), SCENARIO_CODE));

/** Ten seats (user seat 5), pinned deal: every seat limps for $4 and the big blind is to act. */
export const TEN_SEAT_LIMPED: TableState = limpedToBigBlind(
  dealHand(seatSession(configForPlayers(DEFAULT_SESSION_CONFIG, 10)), SCENARIO_CODE),
);

/** Ava (Kc Kd) and Ben (Qc Qd) both play the 5c-9c board straight and split the $60 pot. */
export const SPLIT_STRAIGHT: TableState = defaultTableAfter(
  { 0: 'Kc', 6: 'Kd', 1: 'Qc', 7: 'Qd', 13: '5c', 14: '6d', 15: '7h', 17: '8s', 19: '9c' },
  '3:call 4:fold 5:fold 6:fold 1:raise 2:call 3:fold 1:bet 2:call 1:bet 2:call 1:bet 2:call',
);

/**
 * Default six seats at $160 (or `stacks[seat]`), hand 1, dealt from fixedDeck(fixed) and played through `moves`.
 * Moves of the user (seat 5) go through applyUserAction with `observed` as the decision's snapshot, so each
 * captures the user's view; every other move goes through play. `hints[i]` is the number of Hint / Hide hint
 * selections at the user's i-th decision (0-based), run through the real hint state machine before acting.
 */
export function userTableAfter(
  fixed: Readonly<Record<number, string>>,
  moves: string,
  button: SeatNumber = 6,
  stacks: Readonly<Record<number, number>> = {},
  observed?: readonly ObservedOpponent[],
  hints: Readonly<Record<number, number>> = {},
): TableState {
  const session = seatSession({ button });
  const start: TableState = {
    ...session,
    stacks: session.stacks.map(({ seat, stack }) => ({ seat, stack: stacks[seat] ?? stack })),
  };
  const table: TableState = {
    ...start,
    hand: createHand({ stakes: start.stakes, seats: start.stacks, button, deck: fixedDeck(fixed) }),
    replayCode: SCENARIO_CODE,
  };
  return playUserMoves(table, moves, observed, hints);
}

/** A sit-and-go hand at `level` stakes (button 6, 1,500 chips each), dealt from fixedDeck(fixed) and played
 *  through `moves` as in userTableAfter. */
export function sitAndGoTableAfter(
  level: number,
  fixed: Readonly<Record<number, string>>,
  moves: string,
): TableState {
  const session = seatSession({ gameType: 'sit-and-go', button: 6 });
  const stakes = sitAndGoStakes(level);
  const table: TableState = {
    ...session,
    stakes,
    hand: createHand({
      stakes,
      seats: session.stacks,
      button: 6,
      deck: fixedDeck(fixed),
      gameType: 'sit-and-go',
      level,
    }),
    replayCode: SCENARIO_CODE,
  };
  return playUserMoves(table, moves);
}

/** `table` played through `moves`: the user's (seat 5) through applyUserAction, the rest through play. */
function playUserMoves(
  start: TableState,
  moves: string,
  observed?: readonly ObservedOpponent[],
  hints: Readonly<Record<number, number>> = {},
): TableState {
  let table = start;
  for (const move of moves.split(' ')) {
    const hand = table.hand as HandState;
    const [seat, type] = move.split(':');
    if (Number(seat) !== USER_SEAT) {
      table = { ...table, hand: play(hand, move) };
      continue;
    }
    if (hand.toAct !== USER_SEAT) throw new Error(`Seat ${hand.toAct} is to act, not ${seat}`);
    const action = legalActions(hand).find((a) => a.type === type);
    if (action === undefined) throw new Error(`Seat ${seat} cannot ${type}`);
    let hint = NO_HINT;
    for (let i = 0; i < (hints[table.userDecisions.length] ?? 0); i++) {
      hint = toggleHint(hint, hand).state;
    }
    table = applyUserAction(table, action, observed, hintedAt(hint, table.hand));
  }
  return table;
}

/** TASK-5.3: REVIEW_DECK at button 6 to Ben's (seat 2) flop bet, with the user (seat 5) to act. A sit-and-go
 *  plays level-3 stakes 20/40 with 1,500 chips (Ben 1,540); cash plays $4/$8 with $160 (Ben $154). */
export function flopBetTable(game: 'sit-and-go' | 'cash'): TableState {
  const sitAndGo = game === 'sit-and-go';
  const session = sitAndGo
    ? seatSession({ gameType: 'sit-and-go', button: 6 })
    : seatSession({ button: 6 });
  const stakes: Stakes = sitAndGo
    ? { smallBlind: 20, bigBlind: 40, smallBet: 40, bigBet: 80 }
    : stakesFor({ smallBet: 4, bigBet: 8 });
  const seats = session.stacks.map(({ seat }) => ({
    seat,
    stack: sitAndGo ? (seat === 2 ? 1540 : 1500) : seat === 2 ? 154 : 160,
  }));
  const table: TableState = {
    ...session,
    stakes,
    stacks: seats,
    hand: createHand({ stakes, seats, button: 6, deck: fixedDeck(REVIEW_DECK) }),
    replayCode: SCENARIO_CODE,
  };
  return playUserMoves(table, '3:fold 4:fold 5:call 6:fold 1:call 2:check 1:check 2:bet');
}

/** flopBetTable(game) played to a showdown that Ben's kings win: the user calls the flop, then checks down. */
export function flopBetFinished(game: 'sit-and-go' | 'cash'): TableState {
  return playUserMoves(flopBetTable(game), '5:call 1:fold 2:check 5:check 2:check 5:check');
}

/** A default cash table (button 6) dealt at `stakes` from fixedDeck({}), with `stack` at every seat except
 *  those in `stacks`, then played through `moves`. */
function stakedTable(
  stakes: Stakes,
  stack: number,
  stacks: Readonly<Record<number, number>>,
  moves: string,
): TableState {
  const session = seatSession();
  const seats = session.stacks.map(({ seat }) => ({ seat, stack: stacks[seat] ?? stack }));
  const hand = createHand({ stakes, seats, button: 6, deck: fixedDeck({}) });
  return {
    ...session,
    stakes,
    stacks: seats,
    hand: play(hand, moves),
    replayCode: SCENARIO_CODE,
  };
}

/** $2,500/$5,000 blinds; Cal (seat 3) calls, so Dee (seat 4, stack $1,240) faces a $12,500 pot. */
export const BIG_POT: TableState = stakedTable(
  { smallBlind: 2500, bigBlind: 5000, smallBet: 5000, bigBet: 10000 },
  20000,
  { 4: 1240 },
  '3:call',
);

/** $999 big blind: Ben (seat 2, $1,999) posts it and keeps $1,000; the user ($1,000) faces it after two folds. */
export const BIG_BLIND_999: TableState = stakedTable(
  { smallBlind: 500, bigBlind: 999, smallBet: 999, bigBet: 1998 },
  5000,
  { 2: 1999, 5: 1000 },
  '3:fold 4:fold',
);

/** A default sit-and-go just after the first deal: 1,500 chips each, blinds 10/20 posted. */
export const SIT_AND_GO_DEALT: TableState = dealHand(
  seatSession({ gameType: 'sit-and-go' }),
  SCENARIO_CODE,
);

/** TASK-8.4: a default cash table at `players` seats, pinned deal, with every bot checking or calling until the
 *  user's first preflop decision, so all `players` seats are dealt in and live. */
export function userTurnAt(players: number): TableState {
  let table = dealHand(
    seatSession(configForPlayers(DEFAULT_SESSION_CONFIG, players)),
    SCENARIO_CODE,
  );
  while (nextStep(table) === 'bot') {
    table = stepBot(
      table,
      (view) =>
        (view.legalActions.find((a) => a.type === 'check') ??
          view.legalActions.find((a) => a.type === 'call')) as Action,
    );
  }
  if (nextStep(table) !== 'user') throw new Error(`userTurnAt(${players}): not the user's turn`);
  return table;
}

/** TASK-8.4: a level-1 sit-and-go (blinds 10/20, big bet 40, button 6) where the user (seat 5) has `bigBets` big
 *  bets behind and every other seat 1,500; seats 3 and 4 fold, so the user is to act preflop. */
export function sitAndGoUserAt(bigBets: number): TableState {
  const session = seatSession({ gameType: 'sit-and-go', button: 6 });
  const seats = session.stacks.map(({ seat }) => ({
    seat,
    stack: seat === USER_SEAT ? bigBets * session.stakes.bigBet : 1500,
  }));
  const hand = createHand({
    stakes: session.stakes,
    seats,
    button: 6,
    deck: fixedDeck({}),
    gameType: 'sit-and-go',
    level: 1,
  });
  return {
    ...session,
    stacks: seats,
    hand: play(hand, '3:fold 4:fold'),
    replayCode: SCENARIO_CODE,
  };
}

/** TASK-9.9 (A-4): `start` (the user to act preflop) finished with exactly two user decisions: the user raises,
 *  the first bot to act after the user re-raises, every other bot folds (checks where it cannot fold), and the
 *  user folds. Throws unless the hand has a result and two user decisions. */
export function raiseThenFold(start: TableState): TableState {
  const userMove = (table: TableState, type: Action['type']): TableState => {
    const action = legalActions(table.hand as HandState).find((a) => a.type === type);
    if (nextStep(table) !== 'user' || action === undefined) {
      throw new Error(`raiseThenFold: the user cannot ${type}`);
    }
    return applyUserAction(table, action);
  };
  let reraised = false;
  const botPolicy = (view: PlayerView): Action => {
    if (!reraised) {
      reraised = true;
      const raise = view.legalActions.find((a) => a.type === 'raise');
      if (raise === undefined) throw new Error('raiseThenFold: the first bot cannot re-raise');
      return raise;
    }
    return (view.legalActions.find((a) => a.type === 'fold') ??
      view.legalActions.find((a) => a.type === 'check')) as Action;
  };
  const botsToUser = (from: TableState): TableState => {
    let table = from;
    while (nextStep(table) === 'bot') table = stepBot(table, botPolicy);
    return table;
  };
  const table = botsToUser(userMove(botsToUser(userMove(start, 'raise')), 'fold'));
  if (nextStep(table) !== 'done' || table.userDecisions.length !== 2) {
    throw new Error('raiseThenFold: the hand did not end after two user decisions');
  }
  return table;
}

/** KINGS_SHOWDOWN's finished hand (button 6) as a default sit-and-go at level 1, with final `stacks`. */
export function sitAndGoFinished(stacks: number[]): TableState {
  const sitAndGo: TableState = {
    ...KINGS_SHOWDOWN,
    config: resolveSessionConfig({ gameType: 'sit-and-go' }),
    stakes: stakesFor(SIT_AND_GO_LEVEL_1),
  };
  return withFinalStacks(stacks, sitAndGo);
}

/** TASK-5.7: `dealt` played out by folds (checks where no fold is legal) to its result, with the final stacks
 *  replaced by `stacks` (seat → stack; a seat not listed keeps its own). */
export function finishedWith(
  dealt: TableState,
  stacks: Readonly<Record<number, number>>,
): TableState {
  let hand = dealt.hand as HandState;
  while (hand.result === null) {
    const moves = legalActions(hand);
    const action = moves.find((a) => a.type === 'fold') ?? moves.find((a) => a.type === 'check');
    const applied = applyAction(hand, action as (typeof moves)[number]);
    if (!applied.ok) throw new Error(applied.error.message);
    hand = applied.state;
  }
  return {
    ...dealt,
    hand: {
      ...hand,
      players: hand.players.map((p) => ({ ...p, stack: stacks[p.seat] ?? p.stack })),
    },
  };
}

/** TASK-5.2: the sit-and-go hand dealt after Ava (bot seat 1) busted: seat 1 is empty, seats 2-6 are dealt in
 *  with the button on seat 2, and the user (seat 5) is first to act. */
export const SIT_AND_GO_EMPTY_SEAT: TableState = dealHand(
  nextHand(sitAndGoFinished([0, 1979, 1500, 1500, 1500, 2521])),
  SCENARIO_CODE,
);

/** User Ah 9s, Ben Kd 7c; the board runs Ks 9d 4c, 2h, 6s. */
export const REVIEW_DECK = {
  1: 'Kd',
  7: '7c',
  4: 'Ah',
  10: '9s',
  13: 'Ks',
  14: '9d',
  15: '4c',
  17: '2h',
  19: '6s',
};

/** 4 user and 9 bot decisions to a showdown that Ben wins: raise, flop bet, turn check, river call. */
export const REVIEW_FOUR: TableState = userTableAfter(
  REVIEW_DECK,
  '3:fold 4:fold 5:raise 6:fold 1:fold 2:call 2:check 5:bet 2:call 2:check 5:check 2:bet 5:call',
);

/** The user calls Cal's preflop raise, then folds to Ben's re-raise. */
export const CALL_THEN_FOLD: TableState = userTableAfter(
  REVIEW_DECK,
  '3:raise 4:fold 5:call 6:fold 1:fold 2:raise 3:call 5:fold 2:check 3:bet 2:fold',
);

/** Hand 133: the user (Ah 9s, cutoff) puts in $48 over 5 decisions and loses the $98 pot to Ben's kings. */
export const REVIEW_LOST_48: TableState = {
  ...userTableAfter(
    REVIEW_DECK,
    '3:fold 4:fold 5:raise 6:fold 1:fold 2:raise 5:raise 2:call 2:bet 5:raise 2:call 2:bet 5:raise 2:call 2:bet 5:call',
  ),
  handNumber: 133,
};

/** Board Ks 9d 4c 2h 6s: Ben (Kd 7c) bets the river and shows a pair of kings; Dee (5c 5d) and the user (Ah 9s)
 *  call and muck. Ava (2c 3c), Cal (2d 3d) and Eli (2s 3h) fold preflop. */
export const REVIEW_DEE_MUCKS: TableState = userTableAfter(
  { ...REVIEW_DECK, 3: '5c', 9: '5d' },
  '3:fold 4:call 5:raise 6:fold 1:fold 2:call 4:call 2:check 4:check 5:check 2:check 4:check 5:check 2:bet 4:call 5:call',
);

/** Ben's missed flush draw: Ben (Qh 9h) bets the river on Kh 7h 2c 4d Js; the user (Ah Ks) calls and wins. */
const BEN_BLUFF_DECK = {
  1: 'Qh',
  7: '9h',
  4: 'Ah',
  10: 'Ks',
  13: 'Kh',
  14: '7h',
  15: '2c',
  17: '4d',
  19: 'Js',
};
const BEN_BLUFF_MOVES =
  '3:fold 4:fold 5:raise 6:fold 1:fold 2:call 2:check 5:bet 2:call 2:check 5:check 2:bet';
export const REVIEW_BEN_BLUFFS: TableState = userTableAfter(
  BEN_BLUFF_DECK,
  `${BEN_BLUFF_MOVES} 5:call`,
);

/** As REVIEW_BEN_BLUFFS, but Ben (Kc Jd) bets the river with two pair: no bluff label, the same bluff check. */
export const REVIEW_BEN_VALUE_CALLED: TableState = userTableAfter(
  { ...BEN_BLUFF_DECK, 1: 'Kc', 7: 'Jd' },
  `${BEN_BLUFF_MOVES} 5:call`,
);

/** TASK-18.3 AC#1: the user (Ah 9s) calls Ben's $8 river bet into $40 after Ava folds. */
export const REVIEW_BLUFF_CHECK: TableState = userTableAfter(
  REVIEW_DECK,
  '3:fold 4:fold 5:raise 6:fold 1:call 2:call 1:check 2:check 5:check 1:check 2:bet 5:call 1:fold 2:bet 5:call',
);

/** As REVIEW_BEN_BLUFFS, but the user folds to Ben's river bet (no showdown). */
export const REVIEW_BEN_BLUFF_FOLDED_TO: TableState = userTableAfter(
  BEN_BLUFF_DECK,
  `${BEN_BLUFF_MOVES} 5:fold`,
);

/** Ben (Qc 8d) bets the flop with Air on Kh 7h 2c, calls the turn and checks the river; the user (Ah Ks) wins. */
export const REVIEW_BEN_AIR_FLOP: TableState = userTableAfter(
  { ...BEN_BLUFF_DECK, 1: 'Qc', 7: '8d' },
  '3:fold 4:fold 5:raise 6:fold 1:fold 2:call 2:bet 5:call 2:check 5:bet 2:call 2:check 5:check',
);

/** The user (Qh 9h) bets the river with a missed flush draw and shows; Ben (Ah Ks) calls and shows. */
export const REVIEW_USER_BLUFFS: TableState = userTableAfter(
  { 1: 'Ah', 7: 'Ks', 4: 'Qh', 10: '9h', 13: 'Kh', 14: '7h', 15: '2c', 17: '4d', 19: 'Js' },
  '3:fold 4:fold 5:raise 6:fold 1:fold 2:call 2:check 5:bet 2:call 2:check 5:check 2:check 5:bet 2:call',
);

/** The user (Ah As, cutoff) puts in $16 and wins the whole $72 pot with aces: net +56. */
export const REVIEW_WON_56: TableState = userTableAfter(
  {
    0: 'Qc',
    6: 'Jd',
    1: 'Kd',
    7: '7c',
    2: 'Tc',
    8: 'Th',
    3: '5c',
    9: '5d',
    4: 'Ah',
    10: 'As',
    13: 'Ks',
    14: '9d',
    15: '4c',
    17: '2h',
    19: '6s',
  },
  '3:raise 4:call 5:raise 6:fold 1:raise 2:call 3:call 4:fold 5:call' +
    ' 1:check 2:check 3:check 5:check'.repeat(3),
);

/** The user's one decision is a preflop fold; Ben wins the blinds. */
export const PREFLOP_FOLD_ONLY: TableState = userTableAfter(
  REVIEW_DECK,
  '3:fold 4:fold 5:fold 6:fold 1:fold',
);

/** Button 3: every bot folds to the user in the big blind, who makes no decision. */
export const BB_WALK: TableState = userTableAfter(
  REVIEW_DECK,
  '6:fold 1:fold 2:fold 3:fold 4:fold',
  3,
);

/**
 * Button 3, river checked through on 2c 7d 9h Jc 3s: Dee (4h 4s) and You (8h 8s) show and lose, Ava (5h 5s) mucks
 * behind the eights, and Ben (Kh Ks) shows and wins $16.
 */
export const SHOWN_HANDS: TableState = userTableAfter(
  {
    0: '4h',
    6: '4s',
    1: '8h',
    7: '8s',
    3: '5h',
    9: '5s',
    4: 'Kh',
    10: 'Ks',
    13: '2c',
    14: '7d',
    15: '9h',
    17: 'Jc',
    19: '3s',
  },
  '6:fold 1:call 2:call 3:fold 4:call 5:check' + ' 4:check 5:check 1:check 2:check'.repeat(3),
  3,
);

/** The user's lone preflop raise takes the blinds. */
export const RAISE_TAKES_BLINDS: TableState = userTableAfter(
  REVIEW_DECK,
  '3:fold 4:fold 5:raise 6:fold 1:fold 2:fold',
);

/** $4/$8 flop capped at $16: the user has $12 in and faces the fourth bet (Fold, Call $4). */
export const CAPPED_FLOP: TableState = userTableAfter(
  {},
  '3:fold 4:fold 5:call 6:call 1:fold 2:check 2:check 5:bet 6:raise 2:fold 5:raise 6:raise',
);

export const LIMP_THEN_BET = '3:fold 4:fold 5:call 6:fold 1:fold 2:check 2:bet';

/** The user ($7) limps and faces a $4 flop bet holding $3 (Fold, Call all-in $3). */
export const CALL_ALL_IN: TableState = userTableAfter({}, LIMP_THEN_BET, 6, { 5: 7 });

/** The user ($10) limps and faces a $4 flop bet holding $6 (Fold, Call $4, Raise all-in to $6). */
export const RAISE_ALL_IN: TableState = userTableAfter({}, LIMP_THEN_BET, 6, { 5: 10 });

/** The user ($7) limps and the flop is checked to them holding $3 (Check, Bet all-in $3). */
export const BET_ALL_IN: TableState = userTableAfter(
  {},
  '3:fold 4:fold 5:call 6:fold 1:fold 2:check 2:check',
  6,
  { 5: 7 },
);

/** You Ah As, Ben Kh Ks, Ava Qh Qs; the board runs 2c 7d 9h, Jc, 3s. */
export const SIDE_POT_DECK = {
  4: 'Ah',
  10: 'As',
  1: 'Kh',
  7: 'Ks',
  0: 'Qh',
  6: 'Qs',
  13: '2c',
  14: '7d',
  15: '9h',
  17: 'Jc',
  19: '3s',
};

/** The user ($20) is all-in on the flop; Ava and Ben each put in $60 by the turn's end. */
export const SIDE_POT_MOVES =
  '3:fold 4:fold 5:raise 6:fold 1:raise 2:raise 5:call 1:call' +
  ' 1:bet 2:raise 5:call 1:raise 2:call' +
  ' 1:bet 2:raise 1:raise 2:raise 1:call';

/** River, Ava to act: main pot $60 {Ava, Ben, You} and side pot $80 {Ava, Ben}. */
export const SIDE_POT_RIVER: TableState = userTableAfter(SIDE_POT_DECK, SIDE_POT_MOVES, 6, {
  5: 20,
});

/** River checked through: You win the $60 main pot (aces), Ben the $80 side pot (kings); Ava shows queens. */
export const SIDE_POT_SHOWDOWN: TableState = userTableAfter(
  SIDE_POT_DECK,
  `${SIDE_POT_MOVES} 1:check 2:check`,
  6,
  { 5: 20 },
);

/** Crafted, not dealt (TASK-3.26 A-2): SIDE_POT_SHOWDOWN with You winning the $60 main pot and Ben and Ava
 *  splitting an $81 side pot $41/$40. Ava's contribution gets an extra $1 and the stacks follow the
 *  awards, so the chips still add up ($20 + $60 + $61 = $60 + $81). */
export const SPLIT_SIDE_POT_SHOWDOWN: TableState = (() => {
  const hand = SIDE_POT_SHOWDOWN.hand as HandState;
  const result = hand.result as NonNullable<HandState['result']>;
  return {
    ...SIDE_POT_SHOWDOWN,
    hand: {
      ...hand,
      // From the dealt result (You +60, Ben +80) to the crafted one (You +60, Ben +41, Ava +40 less her $1).
      players: hand.players.map((p) => {
        if (p.seat === 1)
          return { ...p, stack: p.stack + 39, totalContribution: p.totalContribution + 1 };
        return p.seat === 2 ? { ...p, stack: p.stack - 39 } : p;
      }),
      result: {
        ...result,
        awards: [
          { pot: 0, amount: 60, winners: [{ seat: 5, amount: 60 }] },
          {
            pot: 1,
            amount: 81,
            winners: [
              { seat: 2, amount: 41 },
              { seat: 1, amount: 40 },
            ],
          },
        ],
      },
    },
  };
})();

const MOTION_MOVES = ['3:fold', '4:fold', '5:raise 6:call 1:fold', '2:fold', '5:bet', '6:fold'];

/**
 * TASK-4.6: default six seats, one state per table change worth animating (or not). [0] is [1] between hands
 * (no hand); [1] seat 4 to act; [2] the user to act preflop; [3] bets out on seats 1, 2, 5 and 6, the big
 * blind to act; [4] the flop, pot $22, the user first to act; [5] the user's $4 bet out; [6] the user wins $22.
 */
export const MOTION_HISTORY: readonly TableState[] = ((): TableState[] => {
  const states = MOTION_MOVES.map((_, i) =>
    userTableAfter({}, MOTION_MOVES.slice(0, i + 1).join(' ')),
  );
  return [{ ...(states[0] as TableState), hand: null }, ...states];
})();
