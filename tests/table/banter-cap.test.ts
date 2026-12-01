import { describe, expect, it } from 'vitest';
import type { SeatNumber } from '../../src/engine/hand';
import {
  BANTER_QUIET_HANDS,
  banterLineProblem,
  logBanter,
  quietSeats,
  resumedLog,
  tableBanter,
  type BanterBubble,
  type BanterWords,
} from '../../src/table/banter';
import { dealHand, nextHand, type TableState } from '../../src/table/session';
import {
  KINGS_SHOWDOWN,
  SCENARIO_CODE,
  SIT_AND_GO_EMPTY_SEAT,
  withFinalStacks,
} from '../support/table-scenarios';

const ALWAYS_SPEAK = (): BanterWords => () => () => 0;
/** Seat s's words are s * 7 then 0s: distinct line picks per seat, every seat speaks. */
const SEAT_WORDS = (): BanterWords => (seat) => {
  let i = 0;
  return () => (i++ === 1 ? seat * 7 : 0);
};

const botSeats = (t: TableState): SeatNumber[] =>
  t.seats.filter((s) => s.kind === 'bot').map((s) => s.seat);
const bubble = (seat: SeatNumber): BanterBubble => ({
  seat,
  event: { kind: 'won', seat },
  text: 'x',
});

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const v of Object.values(value)) deepFreeze(v);
    Object.freeze(value);
  }
  return value;
}

/** Cal (seat 3) busts at KINGS_SHOWDOWN and the next hand is dealt: seat 3 holds a new bot. */
const BEFORE_REPLACEMENT = withFinalStacks([160, 222, 0, 160, 160, 165]);
const AFTER_REPLACEMENT = dealHand(nextHand(BEFORE_REPLACEMENT), SCENARIO_CODE);

describe('banter cap', () => {
  it('the banter log quiets a bot for 10 hands by bot id and removes only its bubbles', () => {
    const t = KINGS_SHOWDOWN;
    const at = (handNumber: number): TableState => ({ ...t, handNumber });
    // (a)
    expect(BANTER_QUIET_HANDS).toBe(10);
    expect(quietSeats(t, {})).toEqual([]);
    const id4 = t.botIds[4] as number;
    const id2 = t.botIds[2] as number;
    for (let n = 30; n <= 39; n++)
      expect(quietSeats(at(n), { [id4]: 30 }), `hand ${n}`).toEqual([4]);
    expect(quietSeats(at(40), { [id4]: 30 })).toEqual([]);
    expect(quietSeats(at(31), { [id4]: 30, [id2]: 31 })).toEqual([2, 4]);
    // The user and empty sit-and-go seats have no bot id, so no log entry can quiet them.
    const all = Object.fromEntries(
      Array.from({ length: 50 }, (_, i) => [i, SIT_AND_GO_EMPTY_SEAT.handNumber]),
    );
    expect(quietSeats(SIT_AND_GO_EMPTY_SEAT, all)).toEqual(botSeats(SIT_AND_GO_EMPTY_SEAT));
    expect(quietSeats(SIT_AND_GO_EMPTY_SEAT, all)).not.toContain(
      SIT_AND_GO_EMPTY_SEAT.config.userSeat,
    );

    // (b)
    const log = deepFreeze({ [id4]: 3, 77: 5 });
    const frozen = deepFreeze(at(12));
    expect(logBanter(log, frozen, [bubble(4), bubble(2)])).toEqual({ [id4]: 12, [id2]: 12, 77: 5 });
    expect(log).toEqual({ [id4]: 3, 77: 5 });
    expect(logBanter(log, frozen, [])).toEqual(log);

    // (c)
    const resumed = resumedLog(at(21));
    expect(resumed).toEqual(
      Object.fromEntries(botSeats(t).map((seat) => [t.botIds[seat] as number, 21])),
    );
    expect(Object.keys(resumed)).toHaveLength(botSeats(t).length);
    expect(quietSeats(at(30), resumed)).toEqual(botSeats(t));
    expect(quietSeats(at(31), resumed)).toEqual([]);
    const sitAndGo = resumedLog(SIT_AND_GO_EMPTY_SEAT);
    expect(Object.keys(sitAndGo)).toHaveLength(botSeats(SIT_AND_GO_EMPTY_SEAT).length);

    // (d) Every bot newly seated, so each has an event.
    const seated = botSeats(t);
    const uncapped = tableBanter(t, seated, SEAT_WORDS);
    expect(uncapped.length).toBeGreaterThan(1);
    expect(new Set(uncapped.map((b) => b.text)).size).toBeGreaterThan(1);
    expect(tableBanter(t, seated, SEAT_WORDS, {})).toEqual(uncapped);
    for (const { seat } of uncapped) {
      const quiet = { [t.botIds[seat] as number]: t.handNumber - 9 };
      expect(tableBanter(t, seated, SEAT_WORDS, quiet)).toEqual(
        uncapped.filter((b) => b.seat !== seat),
      );
    }

    // (e)
    const busted = BEFORE_REPLACEMENT.botIds[3] as number;
    expect(AFTER_REPLACEMENT.botIds[3]).not.toBe(busted);
    const busterLog = { [busted]: AFTER_REPLACEMENT.handNumber - 1 };
    expect(quietSeats(AFTER_REPLACEMENT, busterLog)).toEqual([]);
    const sat = tableBanter(AFTER_REPLACEMENT, [3], ALWAYS_SPEAK, busterLog);
    expect(sat.map((b) => [b.seat, b.event.kind])).toEqual([[3, 'sat-down']]);
  });

  it('the content rules flag cards, hands and plans by whole word', () => {
    const cases: readonly [string, ReturnType<typeof banterLineProblem>][] = [
      ['Ah, well.', 'card'],
      ['Queen of hearts.', 'card'],
      ['Nice flush.', 'hand'],
      ['Top pair, baby.', 'hand'],
      ['I have it.', 'strategy'],
      ['I’ll raise you.', 'strategy'],
      ['Just a bluff.', 'strategy'],
      ['Well played.', null],
      ['Three of a kind.', 'card'],
      ['Four of a kind', 'card'],
      ['Nice boat.', 'hand'],
      ['I’ll call.', 'strategy'],
      ["I'll call.", 'strategy'],
      ['Seth says hi.', null],
      ['Callum waves.', null],
      ['As', 'card'],
      ['Ah', 'card'],
      ['as', null],
      ['ah', null],
      ['Tc', 'card'],
      ['A ♥', 'card'],
      ['So suited.', 'card'],
      ['Going to win.', 'strategy'],
      ['Love my cards.', 'strategy'],
      ["I've got this.", 'strategy'],
      ['Such value.', 'strategy'],
      ['Nice odds.', 'strategy'],
      ['Re-raise!', 'strategy'],
      ['Nice draw.', 'hand'],
      ['Ace high card.', 'card'],
      ['High card.', 'hand'],
      ['Settle down.', null],
      ['Checkmate.', null],
      ['Good luck, all.', null],
    ];
    for (const [line, problem] of cases) expect(banterLineProblem(line), line).toBe(problem);
  });
});
