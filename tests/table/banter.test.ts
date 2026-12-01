import { describe, expect, it } from 'vitest';
import { seatGenerator } from '../../src/engine/bot-random';
import { parseCard } from '../../src/engine/cards';
import { replayCodeFromWords } from '../../src/engine/deck';
import { createHand, type HandState, type SeatNumber } from '../../src/engine/hand';
import { fnv1a32, Xoshiro128 } from '../../src/engine/seeded-random';
import { sitAndGoStakes } from '../../src/engine/sit-and-go';
import {
  BANTER_DURATION_MS,
  BANTER_EVENT_KINDS,
  BANTER_LINES,
  BANTER_SPEAK_LIMIT,
  banterEvents,
  banterWords,
  chooseBanter,
  newlySeated,
  parseBanterLines,
  tableBanter,
  type BanterEvent,
  type BanterWords,
  type PublicHand,
} from '../../src/table/banter';
import tagLines from '../../src/table/banter/tag.json' with { type: 'json' };
import { botTurn, BOT_STYLES, nextHand, type TableState } from '../../src/table/session';
import { realMoneyOffers } from '../../e2e/support/play-money';
import {
  fixedDeck,
  KINGS_SHOWDOWN,
  play,
  PREFLOP,
  REVIEW_DEE_MUCKS,
  SCENARIO_CODE,
  SIDE_POT_RIVER,
  SIDE_POT_SHOWDOWN,
  SPLIT_STRAIGHT,
  userTableAfter,
  withFinalStacks,
} from '../support/table-scenarios';

const BOTS = [1, 2, 3, 4, 6];
const hand = (t: TableState): HandState => t.hand as HandState;
const events = (t: TableState, seated: SeatNumber[] = []) => banterEvents(hand(t), BOTS, seated);
const lastIndex = (t: TableState): number => hand(t).actions.length - 1;
/** Words from `list` in turn for every seat, counting the draws in `drawn`. */
function listWords(list: readonly number[], drawn: number[] = []): BanterWords {
  return (seat) => {
    let i = 0;
    return () => {
      drawn.push(seat);
      return list[i++ % list.length] as number;
    };
  };
}
const tag = (): 'TAG' => 'TAG';

/** Default table to the flop, where Ava (seat 1) is first to act. */
const TO_FLOP = '3:fold 4:fold 5:call 6:fold 1:call 2:check';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

describe('banter events', () => {
  it('events follow the raise, big-win and showdown-loss rules from public facts', () => {
    // (a) A bet raised by another seat: the bettor. A re-raise: the first raiser.
    const betRaised = userTableAfter({}, `${TO_FLOP} 1:bet 2:raise`);
    expect(events(betRaised)).toEqual([{ kind: 'raised', seat: 1, action: lastIndex(betRaised) }]);
    const reRaised = userTableAfter({}, `${TO_FLOP} 1:bet 2:raise 5:raise`);
    expect(events(reRaised)).toEqual([
      { kind: 'raised', seat: 1, action: lastIndex(reRaised) - 1 },
      { kind: 'raised', seat: 2, action: lastIndex(reRaised) },
    ]);
    // A raise over only the blinds, and a raise of the user's bet: none.
    expect(events(userTableAfter({}, '3:raise'))).toEqual([]);
    expect(events(userTableAfter({}, `${TO_FLOP} 1:check 2:check 5:bet 1:raise`))).toEqual([]);
    // The bet raised is the latest on the raise's street: Ben's turn bet, not Ava's flop bet.
    const turnRaised = userTableAfter(
      {},
      `${TO_FLOP} 1:bet 2:call 5:call 1:check 2:bet 5:call 1:raise`,
    );
    expect(events(turnRaised)).toEqual([
      { kind: 'raised', seat: 2, action: lastIndex(turnRaised) },
    ]);

    // (b) A showdown loser that mucked: lost; folded seats: nothing.
    const mucked = hand(REVIEW_DEE_MUCKS);
    expect(mucked.result?.endedBy).toBe('showdown');
    expect(mucked.result?.showdown.map((s) => s.seat)).not.toContain(4);
    const muckEvents = events(REVIEW_DEE_MUCKS);
    expect(muckEvents).toContainEqual({ kind: 'lost', seat: 4 });
    for (const seat of mucked.players.filter((p) => p.folded).map((p) => p.seat)) {
      expect(muckEvents.filter((e) => e.seat === seat && e.kind !== 'raised')).toEqual([]);
    }
    // A seat that won only a side pot hasn't lost (Ben wins the $80 side pot; with a bigger big bet, no won).
    const sidePot = hand(SIDE_POT_SHOWDOWN);
    const bigger = { ...sidePot, stakes: { bigBet: 100 } };
    const sideEvents = banterEvents(bigger, BOTS, []).filter((e) => e.kind !== 'raised');
    expect(sideEvents).toEqual([{ kind: 'lost', seat: 1 }]);

    // (c) A split counts only each bot's share: $30 each of $60 isn't 10 big bets at $4.
    const split = hand(SPLIT_STRAIGHT);
    expect(split.result?.awards[0]?.winners).toHaveLength(2);
    expect(banterEvents({ ...split, stakes: { bigBet: 4 } }, BOTS, [])).toEqual([]);
    expect(banterEvents({ ...split, stakes: { bigBet: 3 } }, BOTS, [])).toEqual([
      { kind: 'won', seat: 1 },
      { kind: 'won', seat: 2 },
    ]);

    // (d) A sit-and-go hand uses its level's big bet.
    const stakes = sitAndGoStakes(3);
    const sng = play(
      createHand({
        stakes,
        seats: BOTS.map((seat) => ({ seat, stack: 1500 })),
        button: 6,
        deck: fixedDeck({}),
        gameType: 'sit-and-go',
        level: 3,
      }),
      '3:fold 4:fold 6:fold 1:fold',
    );
    const awarded = (amount: number): PublicHand => ({
      ...sng,
      result: {
        endedBy: 'fold',
        awards: [{ pot: 0, amount, winners: [{ seat: 2, amount }] }],
      },
    });
    expect(banterEvents(awarded(10 * stakes.bigBet), BOTS, [])).toEqual([{ kind: 'won', seat: 2 }]);
    expect(banterEvents(awarded(10 * stakes.bigBet - 1), BOTS, [])).toEqual([]);

    // (e) Order: sat-down (ascending), raised (action order), then won/lost (ascending).
    const ordered = events(SIDE_POT_SHOWDOWN, [4, 1]);
    expect(ordered.map((e) => [e.kind, e.seat])).toEqual([
      ['sat-down', 1],
      ['sat-down', 4],
      ['raised', 1],
      ['raised', 1],
      ['raised', 2],
      ['raised', 1],
      ['raised', 2],
      ['raised', 1],
      ['lost', 1],
      ['won', 2],
    ]);
    const raises = ordered.flatMap((e) => (e.kind === 'raised' ? [e.action] : []));
    expect(raises).toEqual([...raises].sort((a, b) => a - b));
    for (const i of raises) expect(sidePot.actions[i]?.type).toBe('raise');
    // Seated seats that aren't bots get nothing.
    expect(banterEvents(sidePot, [1], [4, 1]).filter((e) => e.kind === 'sat-down')).toEqual([
      { kind: 'sat-down', seat: 1 },
    ]);

    // (f) Before the result: no won/lost.
    expect(events(SIDE_POT_RIVER).every((e) => e.kind === 'raised')).toBe(true);

    // (g) Hole cards and the deck aren't read.
    const swapped: HandState = {
      ...sidePot,
      deck: [...sidePot.deck].reverse(),
      players: sidePot.players.map((p) => ({
        ...p,
        holeCards: [parseCard('2c'), parseCard('2d')],
      })),
    };
    expect(banterEvents(swapped, BOTS, [4, 1])).toEqual(ordered);
  });

  it('newly seated bots are those whose bot id changed', () => {
    const busted = withFinalStacks([0, 222, 0, 160, 160, 165]);
    expect(newlySeated(busted, nextHand(busted))).toEqual([1, 3]);
    expect(newlySeated(KINGS_SHOWDOWN, nextHand(KINGS_SHOWDOWN))).toEqual([]);
  });
});

describe('banter choice', () => {
  it('choice is seeded per seat from the replay code, at most once per hand, prefix-stable and apart from bot seeds', () => {
    // (a) The banter generator, fresh per call, apart from the seat's decision generator.
    const codes = [
      SCENARIO_CODE,
      replayCodeFromWords([0xba7e, 4, 2, 0]),
      replayCodeFromWords([1, 2, 3, 4]),
    ];
    for (const code of codes) {
      for (let seat = 1; seat <= 10; seat++) {
        const expected = new Xoshiro128(fnv1a32(`${code}/banter/${seat}`));
        const first = banterWords(code)(seat);
        const words = [first(), first(), first(), first()];
        expect(words).toEqual([1, 2, 3, 4].map(() => expected.nextUint32()));
        expect(banterWords(code)(seat)()).toBe(words[0]);
        expect(words[0]).not.toBe(seatGenerator(code, seat).nextUint32());
      }
    }

    // (b) 2^30 - 1 speaks, 2^30 doesn't.
    const won: BanterEvent[] = [{ kind: 'won', seat: 3 }];
    expect(BANTER_SPEAK_LIMIT).toBe(2 ** 30);
    expect(chooseBanter(won, tag, listWords([2 ** 30 - 1, 2]))).toEqual([
      { seat: 3, event: won[0], text: BANTER_LINES.TAG.won[2] },
    ]);
    expect(chooseBanter(won, tag, listWords([2 ** 30]))).toEqual([]);

    // (c) After a seat speaks, its later events draw nothing; other seats still draw.
    const drawn: number[] = [];
    const many: BanterEvent[] = [
      { kind: 'raised', seat: 3, action: 5 },
      { kind: 'raised', seat: 1, action: 7 },
      { kind: 'won', seat: 3 },
      { kind: 'lost', seat: 1 },
    ];
    const once = chooseBanter(many, tag, listWords([0], drawn));
    expect(once.map((b) => [b.seat, b.event.kind])).toEqual([
      [3, 'raised'],
      [1, 'raised'],
    ]);
    expect(drawn).toEqual([3, 3, 1, 1]);
    // A seat that doesn't speak keeps drawing for its later events.
    const quiet: number[] = [];
    expect(chooseBanter(many, tag, listWords([2 ** 30, 0, 1], quiet)).map((b) => b.event)).toEqual([
      { kind: 'won', seat: 3 },
      { kind: 'lost', seat: 1 },
    ]);
    expect(quiet).toEqual([3, 1, 3, 3, 1, 1]);

    // (d) Same input, same bubbles; events added at the end keep the earlier bubbles.
    const words = banterWords(SCENARIO_CODE);
    const all = chooseBanter(many, tag, words);
    expect(chooseBanter(many, tag, words)).toEqual(all);
    for (let n = 0; n <= many.length; n++) {
      const part = chooseBanter(many.slice(0, n), tag, words);
      expect(all.slice(0, part.length)).toEqual(part);
    }

    // (e) Bad words.
    for (const w of [-1, 2 ** 32, 1.5]) {
      expect(() => chooseBanter(won, tag, listWords([w]))).toThrow(
        new RangeError(`Banter word out of range: ${w}`),
      );
    }

    // (f) tableBanter leaves the table and the bot's seed alone.
    const table = deepFreeze(structuredClone(PREFLOP));
    const before = JSON.stringify(table);
    const seed = botTurn(table).seed;
    tableBanter(table, [6], () => listWords([0]));
    tableBanter(table, [6]);
    expect(JSON.stringify(table)).toBe(before);
    expect(botTurn(table).seed).toBe(seed);
    expect(tableBanter({ ...table, hand: null }, [6], () => listWords([0]))).toEqual([]);
    expect(tableBanter({ ...table, replayCode: null }, [6], () => listWords([0]))).toEqual([]);
    expect(BANTER_DURATION_MS).toEqual({ rapid: 1500, realistic: 3000 });
  });

  it('line files are validated with the first problem named', () => {
    const file = tagLines as unknown as Record<string, unknown> & {
      lines: Record<string, string[]>;
    };
    const fails = (raw: unknown, message: string) =>
      expect(() => parseBanterLines(raw, 'x.json')).toThrow(new RangeError(`x.json: ${message}`));
    fails(null, 'expected format "tlh-banter" version 1');
    fails({ ...file, version: 2 }, 'expected format "tlh-banter" version 1');
    fails({ ...file, style: 'Shark' }, 'unknown style "Shark"');
    fails({ ...file, lines: undefined }, 'TAG has no "sat-down" lines');
    fails({ ...file, lines: { ...file.lines, lost: 'Well played.' } }, 'TAG has no "lost" lines');
    for (const bad of ['', ' Hi', 'Raise to $8', 'Seat 3', 'x'.repeat(49), 7]) {
      fails(
        { ...file, lines: { ...file.lines, won: [bad] } },
        `TAG line "${String(bad)}" must be 1-48 trimmed characters with no $ or digits`,
      );
    }
    fails({ ...file, lines: { ...file.lines, lost: ['Noted.'] } }, 'TAG repeats line "Noted."');
    expect(parseBanterLines(file, 'tag.json')).toEqual({ style: 'TAG', lines: BANTER_LINES.TAG });
  });
});

/** The Q-1-approved lines (spec §5 "Lines"). */
const APPROVED = {
  TAG: {
    'sat-down': ['Evening, everyone.', 'Good luck, all.', 'Ready when you are.'],
    raised: ['Interesting.', 'Noted.', 'Alright then.'],
    won: ['That one went my way.', 'Patience paid off.', 'Steady does it.'],
    lost: ['Well played.', 'Fair result. Next one.', "Can't take them all."],
  },
  'Calling station': {
    'sat-down': ['Hi all! Love this game.', 'Room for one more?', 'Just here for the fun!'],
    raised: ['Ooh, exciting!', "Now it's a party!", "Well, isn't this fun."],
    won: ['Glad I stuck around!', 'See? Worth a look!', 'Lucky me!'],
    lost: ['Had to see it.', 'Oh well, it was fun.', 'Curiosity strikes again.'],
  },
  Maniac: {
    'sat-down': ["Let's make some noise!", "Who's ready for action?", "Let's liven this table up!"],
    raised: ["Oh, it's on now!", 'Bring it!', "Now we're talking!"],
    won: ['Boom! Stack them up!', 'Fortune favours the bold!', 'Who wants more?'],
    lost: ['Worth it!', 'Easy come, easy go!', 'Shake it off. Again!'],
  },
  Rock: {
    'sat-down': ['Evening.', 'Hello.', 'Quiet table, I hope.'],
    raised: ['Hmm.', 'I see.', 'Careful now.'],
    won: ['Finally.', 'Worth the wait.', 'Slow and steady.'],
    lost: ['So it goes.', 'Back to waiting.', 'Hm. Next.'],
  },
};

describe('banter lines', () => {
  it('every line is short, plain and free of money, number and insult words', () => {
    expect(BANTER_LINES).toEqual(APPROVED);
    const lines = BOT_STYLES.flatMap((style) =>
      BANTER_EVENT_KINDS.flatMap((kind) => BANTER_LINES[style][kind]),
    );
    expect(lines).toHaveLength(48);
    for (const line of lines) {
      expect(line.length).toBeGreaterThanOrEqual(1);
      expect(line.length).toBeLessThanOrEqual(48);
      expect(line).toBe(line.trim());
      expect(line).not.toMatch(/[$\d]/);
      expect(line).not.toMatch(/\b(limit|remaining|left|cost|free hints?|folded|rebuys)\b/i);
      expect(line).not.toMatch(/\bto act\b/i);
      expect(realMoneyOffers(line)).toEqual([]);
      expect(line).not.toMatch(/\b(idiot|stupid|fish|donk\w*|loser|clown|noob|sucker)\b/i);
    }
  });
});
