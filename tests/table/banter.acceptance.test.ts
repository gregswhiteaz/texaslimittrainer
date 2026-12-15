import { describe, expect, it } from 'vitest';
import { decideStyle } from '../../src/bots/decide';
import { botRandom } from '../../src/engine/bot-random';
import { replayCodeFromWords } from '../../src/engine/deck';
import type { HandState, SeatNumber } from '../../src/engine/hand';
import {
  BANTER_EVENT_KINDS,
  BANTER_LINES,
  banterEvents,
  newlySeated,
  parseBanterLines,
  tableBanter,
  type BanterBubble,
  type BanterEventKind,
  type BanterWords,
} from '../../src/table/banter';
import callingStationLines from '../../src/table/banter/calling-station.json' with { type: 'json' };
import maniacLines from '../../src/table/banter/maniac.json' with { type: 'json' };
import rockLines from '../../src/table/banter/rock.json' with { type: 'json' };
import tagLines from '../../src/table/banter/tag.json' with { type: 'json' };
import {
  applyBotDecision,
  applyUserAction,
  BOT_STYLES,
  botTurn,
  configForLineUp,
  dealHand,
  DEFAULT_SESSION_CONFIG,
  nextHand,
  nextStep,
  rebuy,
  seatSession,
  type BotStyle,
  type TableState,
} from '../../src/table/session';
import { checkOrCall } from '../support/session-play';
import { SCENARIO_CODE, userTableAfter, withFinalStacks } from '../support/table-scenarios';

// TASK-4.2: bot banter from the hand's public record, chosen by a seeded banter generator.

/** Every seat's words come from `list`, fresh per seat. */
const wordsOf = (list: readonly number[]) => (): BanterWords => () => {
  let i = 0;
  return () => list[i++ % list.length] as number;
};
const ALWAYS_SPEAK = wordsOf([0]);
const NEVER_SPEAK = wordsOf([2 ** 30]);

/** Cal (seat 3) wins $72 uncontested at $4/$8 (9 big bets). */
const CAL_72 = userTableAfter(
  {},
  '3:raise 4:call 5:call 6:call 1:call 2:call 1:check 2:check 3:bet 4:call 5:call 6:call 1:call 2:call 1:check 2:check 3:bet 4:fold 5:fold 6:fold 1:fold 2:fold',
);
/** Cal (seat 3) wins $80 uncontested at $4/$8 (10 big bets). */
const CAL_80 = userTableAfter(
  {},
  '3:raise 4:call 5:call 6:call 1:call 2:call 1:check 2:check 3:bet 4:call 5:call 6:call 1:fold 2:fold 3:bet 4:call 5:fold 6:fold 3:bet 4:fold',
);

const hand = (t: TableState): HandState => t.hand as HandState;
const award = (t: TableState, seat: SeatNumber): number =>
  (hand(t).result?.awards ?? [])
    .flatMap((a) => a.winners)
    .filter((w) => w.seat === seat)
    .reduce((sum, w) => sum + w.amount, 0);
const withStyle = (t: TableState, seat: SeatNumber, style: BotStyle): TableState => ({
  ...t,
  seats: t.seats.map((s) => (s.seat === seat ? { ...s, style } : s)),
});
const styleOf = (t: TableState, seat: SeatNumber): BotStyle =>
  t.seats.find((s) => s.seat === seat)?.style as BotStyle;

/** AC#8: Cal (seat 3) busts at KINGS_SHOWDOWN and the next hand is dealt. */
const BEFORE_REPLACEMENT = withFinalStacks([160, 222, 0, 160, 160, 165]);
const AFTER_REPLACEMENT = dealHand(nextHand(BEFORE_REPLACEMENT), SCENARIO_CODE);

const FILES: readonly [string, unknown, BotStyle][] = [
  ['tag.json', tagLines, 'TAG'],
  ['calling-station.json', callingStationLines, 'Calling station'],
  ['maniac.json', maniacLines, 'Maniac'],
  ['rock.json', rockLines, 'Rock'],
];

/** A-11: the first word 0 from 0xba7e whose run gives all four kinds (0xba7e gives no sit-down bubble). */
// TASK-16.9: 0xba7f's session no longer has a bust once the Rock semi-bluffs.
const FIRST_WORD = 0xba80;
/** A-11 hand i's replay code. */
const codeOf = (first: number, i: number) => replayCodeFromWords([first, 4, 2, i]);

/** The test's own oracle (spec SPEC-01): the bubble's event from the hand's public record. */
function eventHolds(t: TableState, bubble: BanterBubble, seated: readonly SeatNumber[]): boolean {
  const h = hand(t);
  const { seat, event } = bubble;
  switch (event.kind) {
    case 'won':
      return award(t, seat) >= 80;
    case 'lost':
      return (
        h.result?.endedBy === 'showdown' &&
        h.players.some((p) => p.seat === seat && !p.folded) &&
        award(t, seat) === 0
      );
    case 'raised': {
      const raise = h.actions[event.action];
      if (raise?.type !== 'raise' || raise.seat === seat) return false;
      const earlier = h.actions
        .slice(0, event.action)
        .filter((a) => a.street === raise.street && (a.type === 'bet' || a.type === 'raise'));
      return earlier.at(-1)?.seat === seat;
    }
    case 'sat-down':
      return seated.includes(seat);
  }
}

/** One Mixed session of 1,000 hands, as A-11; every hand's bubbles and states. */
function mixedRun(first: number): {
  hands: { done: TableState; seated: SeatNumber[]; states: BanterBubble[][] }[];
} {
  let next = seatSession(configForLineUp(DEFAULT_SESSION_CONFIG, 6, 'Mixed'));
  let previous: TableState | null = null;
  const hands: { done: TableState; seated: SeatNumber[]; states: BanterBubble[][] }[] = [];
  for (let i = 0; i < 1000; i++) {
    if (nextStep(next) === 'rebuy') next = rebuy(next);
    let t = dealHand(next, codeOf(first, i));
    const seated = previous === null ? [] : newlySeated(previous, t);
    const states = [tableBanter(t, seated)];
    for (;;) {
      const step = nextStep(t);
      if (step === 'done') break;
      if (step === 'bot') {
        const turn = botTurn(t);
        t = applyBotDecision(t, turn, decideStyle(turn.view, turn.style, botRandom(turn.seed)));
      } else {
        t = applyUserAction(t, checkOrCall(hand(t)));
      }
      states.push(tableBanter(t, seated));
    }
    hands.push({ done: t, seated, states });
    previous = t;
    next = nextHand(t);
  }
  return { hands };
}

describe('banter acceptance', () => {
  it('a 1,000-hand seeded Mixed session shows bubbles only after the four events and sit-down bubbles only from the new bot', () => {
    const { hands } = mixedRun(FIRST_WORD);
    const kinds = new Set<BanterEventKind>();
    const styles = new Set<BotStyle>();
    for (const { done, seated, states } of hands) {
      const bubbles = states.at(-1) as BanterBubble[];
      for (const state of states) expect(bubbles.slice(0, state.length)).toEqual(state);
      const seats = bubbles.map((b) => b.seat);
      expect(new Set(seats).size).toBe(seats.length);
      for (const bubble of bubbles) {
        expect(eventHolds(done, bubble, seated), JSON.stringify(bubble)).toBe(true);
        if (bubble.event.kind === 'sat-down') expect(seated).toContain(bubble.seat);
        const style = styleOf(done, bubble.seat);
        expect(BANTER_LINES[style][bubble.event.kind]).toContain(bubble.text);
        kinds.add(bubble.event.kind);
        styles.add(style);
      }
    }
    expect([...kinds].sort()).toEqual([...BANTER_EVENT_KINDS].sort());
    expect([...styles].sort()).toEqual([...BOT_STYLES].sort());
  }, 60_000);

  it('a bot that wins an uncontested 72 dollar pot at 4/8 shows no bubble', () => {
    expect(hand(CAL_72).result?.endedBy).toBe('fold');
    expect(award(CAL_72, 3)).toBe(72);
    expect(banterEvents(hand(CAL_72), [1, 2, 3, 4, 6], [])).toEqual([]);
    expect(tableBanter(CAL_72, [], ALWAYS_SPEAK)).toEqual([]);
  });

  it('a bot that wins an uncontested 80 dollar pot at 4/8 shows a bubble when seeded to speak', () => {
    expect(hand(CAL_80).result?.endedBy).toBe('fold');
    expect(award(CAL_80, 3)).toBe(80);
    expect(tableBanter(CAL_80, [], wordsOf([0, 1]))).toEqual([
      { seat: 3, event: { kind: 'won', seat: 3 }, text: BANTER_LINES.TAG.won[1] },
    ]);
    expect(tableBanter(CAL_80, [], NEVER_SPEAK)).toEqual([]);
  });

  it('each style has at least 10 lines and a file with fewer fails naming its style', () => {
    expect(Object.keys(BANTER_LINES).sort()).toEqual([...BOT_STYLES].sort());
    const all: string[] = [];
    for (const style of BOT_STYLES) {
      const groups = BANTER_LINES[style];
      for (const kind of BANTER_EVENT_KINDS) expect(groups[kind].length).toBeGreaterThan(0);
      const lines = BANTER_EVENT_KINDS.flatMap((kind) => groups[kind]);
      expect(lines.length).toBeGreaterThanOrEqual(10);
      all.push(...lines);
    }
    expect(all).toHaveLength(48);
    expect(new Set(all).size).toBe(48);
    for (const [fileName, raw, style] of FILES) {
      const file = raw as { lines: Record<BanterEventKind, string[]> };
      // Three lines off, one from each of three groups, so every group stays non-empty: 9 remain.
      const short = {
        ...file,
        lines: {
          ...file.lines,
          raised: file.lines.raised.slice(1),
          won: file.lines.won.slice(1),
          lost: file.lines.lost.slice(1),
        },
      };
      expect(() => parseBanterLines(short, fileName)).toThrow(
        new RangeError(`${fileName}: ${style} has 9 lines; at least 10 are needed`),
      );
      const noWon = { ...file, lines: { ...file.lines, won: [] } };
      expect(() => parseBanterLines(noWon, fileName)).toThrow(style);
      expect(() => parseBanterLines(noWon, fileName)).toThrow(RangeError);
    }
  });

  it("a bot of each style speaks one of its own style's lines", () => {
    for (const style of BOT_STYLES) {
      const others = BOT_STYLES.filter((s) => s !== style).flatMap((s) =>
        BANTER_EVENT_KINDS.flatMap((kind) => BANTER_LINES[s][kind]),
      );
      for (const k of [0, 1, 2]) {
        const [bubble, ...rest] = tableBanter(withStyle(CAL_80, 3, style), [], wordsOf([0, k]));
        expect(rest).toEqual([]);
        expect(bubble?.text).toBe(BANTER_LINES[style].won[k]);
        expect(others).not.toContain(bubble?.text);
      }
      const [sat] = tableBanter(withStyle(AFTER_REPLACEMENT, 3, style), [3], ALWAYS_SPEAK);
      expect(sat?.event).toEqual({ kind: 'sat-down', seat: 3 });
      expect(BANTER_LINES[style]['sat-down']).toContain(sat?.text);
    }
  });

  it('a replacement bot that sits down speaks and no other bot does', () => {
    const before = BEFORE_REPLACEMENT.seats.find((s) => s.seat === 3);
    const after = AFTER_REPLACEMENT.seats.find((s) => s.seat === 3);
    expect(before?.name).toBe('Cal');
    expect(after?.name).toBe('Jay');
    expect(AFTER_REPLACEMENT.botIds[3]).not.toBe(BEFORE_REPLACEMENT.botIds[3]);
    expect(newlySeated(BEFORE_REPLACEMENT, AFTER_REPLACEMENT)).toEqual([3]);
    const bubbles = tableBanter(AFTER_REPLACEMENT, [3], ALWAYS_SPEAK);
    expect(bubbles).toHaveLength(1);
    expect(bubbles[0]?.seat).toBe(3);
    expect(bubbles[0]?.event.kind).toBe('sat-down');
    expect(BANTER_LINES.TAG['sat-down']).toContain(bubbles[0]?.text);
  });
});
