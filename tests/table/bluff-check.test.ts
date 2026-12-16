import { describe, expect, it, vi } from 'vitest';
import type { EquityInput, EquityResult } from '../../src/advice/equity';
import { callOdds, recommendPostflop } from '../../src/advice/postflop';
import type { HandState } from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import { bluffCheckTip } from '../../src/table/review';
import type { TableState } from '../../src/table/session';
import {
  CALL_ALL_IN,
  REVIEW_BLUFF_CHECK,
  REVIEW_DECK,
  sitAndGoTableAfter,
  userTableAfter,
} from '../support/table-scenarios';

vi.setConfig({ testTimeout: 30_000 });

const equity = (input: EquityInput): EquityResult => ({
  hero: { win: 0.4, tie: 0, equity: 0.4 },
  opponents: input.opponents.map(() => ({ win: 0, tie: 0, equity: 0 })),
  method: 'sampled',
  trials: 1,
});

const NAMES = new Map([
  [1, 'Ava'],
  [2, 'Ben'],
  [3, 'Cal'],
  [4, 'Dee'],
  [5, 'You'],
  [6, 'Eli'],
]);

const AC1_TIP =
  "Bluff check: Ben's $8 bet into $40 must make you fold 16.7% of the time (1 in 6). Calling $8 to win $48 pays " +
  'if Ben is bluffing at least 14.3% of the time (1 in 7).';

const RIVER40 =
  '3:fold 4:fold 5:raise 6:fold 1:call 2:call 1:check 2:check 5:check 1:check 2:bet 5:call 1:fold';

const AC_HANDS: readonly TableState[] = [
  REVIEW_BLUFF_CHECK,
  userTableAfter(
    REVIEW_DECK,
    '3:fold 4:fold 5:call 6:call 1:call 2:check 1:bet 2:call 5:call 6:call 1:bet 2:call 5:call 6:fold 1:bet 2:fold 5:call',
  ),
  userTableAfter(
    REVIEW_DECK,
    '3:fold 4:fold 5:call 6:fold 1:call 2:check 1:check 2:check 5:check 1:bet 2:fold 5:call 1:bet 5:call',
  ),
  sitAndGoTableAfter(
    1,
    REVIEW_DECK,
    '3:fold 4:fold 5:call 6:fold 1:call 2:check 1:check 2:bet 5:call 1:call 1:check 2:bet 5:call 1:fold 2:bet 5:call',
  ),
  sitAndGoTableAfter(
    7,
    REVIEW_DECK,
    '3:fold 4:fold 5:raise 6:fold 1:call 2:call 1:check 2:check 5:check 1:check 2:check 5:check 1:check 2:bet 5:call 1:fold',
  ),
];

const userView = (table: TableState): PlayerView =>
  playerView(table.hand as HandState, table.config.userSeat);

const decisionOn = (table: TableState, street: PlayerView['street']) => {
  const decision = table.userDecisions.find((d) => d.view.street === street);
  if (decision === undefined) throw new Error(`No ${street} decision`);
  return decision;
};

describe('callOdds', () => {
  it('callOdds matches recommendPostflop', () => {
    const views = [
      ...AC_HANDS.flatMap((t) => t.userDecisions.map((d) => d.view)),
      userView(CALL_ALL_IN),
    ].filter((v) => v.street !== 'preflop');
    expect(views.length).toBeGreaterThan(10);
    for (const view of views) {
      const odds = callOdds(view);
      const advice = recommendPostflop(view, { equity });
      expect({ callAmount: odds.callAmount, pot: odds.pot }).toEqual({
        callAmount: advice.callAmount,
        pot: advice.pot,
      });
    }
    expect(callOdds(userView(CALL_ALL_IN))).toEqual({ owed: 4, callAmount: 3, pot: 13 });
  });
});

describe('bluffCheckTip', () => {
  it('bluffCheckTip names the last river bettor on every river decision that owes chips', () => {
    const river = decisionOn(REVIEW_BLUFF_CHECK, 'river');
    expect(bluffCheckTip(river.view, NAMES)).toBe(AC1_TIP);

    const betThenRaise = userView(
      userTableAfter(
        REVIEW_DECK,
        '3:fold 4:fold 5:raise 6:fold 1:call 2:call 1:check 2:check 5:check 1:check 2:check 5:check 1:bet 2:raise',
      ),
    );
    expect(betThenRaise.street).toBe('river');
    expect(bluffCheckTip(betThenRaise, NAMES)).toBe(
      "Bluff check: Ben's $16 raise into $32 must make you fold 33.3% of the time (1 in 3). Calling $16 to win $48 " +
        'pays if Ben is bluffing at least 25.0% of the time (1 in 4).',
    );

    const reRaise = userView(userTableAfter(REVIEW_DECK, `${RIVER40} 2:bet 5:raise 2:raise`));
    expect(bluffCheckTip(reRaise, NAMES)).toBe(
      "Bluff check: Ben's $16 raise into $64 must make you fold 20.0% of the time (1 in 5). Calling $8 to win $80 " +
        'pays if Ben is bluffing at least 9.1% of the time (1 in 11).',
    );

    const nothingOwed = userView(userTableAfter(REVIEW_DECK, `${RIVER40} 2:check`));
    expect(bluffCheckTip(nothingOwed, NAMES)).toBeNull();

    for (const street of ['preflop', 'flop', 'turn'] as const) {
      const { view } = decisionOn(REVIEW_BLUFF_CHECK, street);
      expect(bluffCheckTip(view, NAMES)).toBeNull();
    }
  });

  it('bluffCheckTip names the bettor and defaults to dollars', () => {
    const { view } = decisionOn(REVIEW_BLUFF_CHECK, 'river');
    const withoutBen = new Map([...NAMES].filter(([seat]) => seat !== 2));
    expect(() => bluffCheckTip(view, withoutBen)).toThrow(
      new RangeError('Seat 2 is not at the table'),
    );
    expect(bluffCheckTip(view, NAMES)).toBe(AC1_TIP);
  });
});
