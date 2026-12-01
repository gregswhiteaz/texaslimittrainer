import { describe, expect, it, vi } from 'vitest';
import type { ReplayCode } from '../../src/engine/deck';
import { checkStep, type Violation } from '../../src/engine/invariants';
import { sitAndGoStakes } from '../../src/engine/sit-and-go';
import { runPlaytest, type PlayedHand, type PlaytestOptions } from '../../src/playtest/runner';
import { formatSitAndGoLines, SitAndGoCheck } from '../../src/playtest/sng-check';

/** The run's hands; `violateAt` forces a violation at that player action of the run. */
function play(options: PlaytestOptions, violateAt?: number): PlayedHand[] {
  const hands: PlayedHand[] = [];
  let actions = 0;
  const seams =
    violateAt === undefined
      ? {}
      : {
          onAction: (step: Parameters<typeof checkStep>[0]): readonly Violation[] =>
            ++actions === violateAt ? [{ invariant: 'chips', message: 'forced' }] : checkStep(step),
        };
  runPlaytest(options, (hand) => hands.push(hand), seams);
  return hands;
}

function check(hands: readonly PlayedHand[]) {
  const checker = new SitAndGoCheck();
  for (const hand of hands) checker.add(hand);
  return checker.tally();
}

const alive = (hand: PlayedHand) => hand.final.players.filter((p) => p.stack > 0).length;

/** The hand number within its sit-and-go of each hand (a new one starts after a finish or a violation). */
function sngHands(hands: readonly PlayedHand[]): number[] {
  let h = 0;
  return hands.map((_, i) => {
    const prev = hands[i - 1];
    const fresh =
      prev === undefined || prev.violations > 0 || prev.final.result === null || alive(prev) < 2;
    h = fresh ? 1 : h + 1;
    return h;
  });
}

vi.setConfig({ testTimeout: 30_000 });

const replace = (hands: readonly PlayedHand[], i: number, hand: PlayedHand) =>
  hands.map((h, j) => (j === i ? hand : h));

describe('SitAndGoCheck', () => {
  it('SitAndGoCheck accepts real sit-and-gos and flags each broken structure rule', () => {
    const hands = play({ hands: 300, seed: 1000402, size: 2, game: 'sng', lineUp: 'Mixed' });
    const clean = check(hands);
    expect(clean.problems).toBe(0);
    expect(clean.first).toBeNull();
    expect(clean.finished).toBeGreaterThanOrEqual(3);
    expect(clean.started - clean.finished).toBe(alive(hands[299] as PlayedHand) >= 2 ? 1 : 0);
    expect(check([])).toEqual({ started: 0, finished: 0, problems: 0, first: null });

    // (a) seat 2 starts with 1400.
    const first = hands[0] as PlayedHand;
    const shortSeats = first.record.seats.map((s) => (s.seat === 2 ? { ...s, stack: 1400 } : s));
    const a = check(
      replace(hands, 0, { ...first, record: { ...first.record, seats: shortSeats } }),
    );
    expect(a.problems).toBe(1);
    expect(a.first).toEqual({
      handNumber: 1,
      replayCode: first.record.replayCode,
      message: 'seat 2 starts the sit-and-go with 1400 chips, not 1500',
    });

    const oneSeat = first.record.seats.filter((s) => s.seat === 1);
    expect(
      check(replace(hands, 0, { ...first, record: { ...first.record, seats: oneSeat } })).first
        ?.message,
    ).toBe('seat 2 is not dealt into the first hand of the sit-and-go');

    // (b) hand 11 at level 1; (c) hand 11 at level 2 with level 1's stakes.
    const at11 = sngHands(hands).indexOf(11);
    const eleventh = hands[at11] as PlayedHand;
    const seatOneOnly = eleventh.record.seats.filter((s) => s.seat === 1);
    const prevStack = (hands[at11 - 1] as PlayedHand).final.players.find(
      (p) => p.seat === 2,
    )?.stack;
    expect(
      check(
        replace(hands, at11, { ...eleventh, record: { ...eleventh.record, seats: seatOneOnly } }),
      ).first?.message,
    ).toBe(`seat 2 has ${prevStack} chips but is not dealt into hand 11 of the sit-and-go`);
    const noLevel = { ...eleventh.record, level: undefined };
    expect(check(replace(hands, at11, { ...eleventh, record: noLevel })).first?.message).toBe(
      'hand 11 of the sit-and-go is at level none, not level 2',
    );
    expect(eleventh.record.level).toBe(2);
    const b = check(
      replace(hands, at11, { ...eleventh, record: { ...eleventh.record, level: 1 } }),
    );
    expect(b.problems).toBe(1);
    expect(b.first).toEqual({
      handNumber: at11 + 1,
      replayCode: eleventh.record.replayCode,
      message: 'hand 11 of the sit-and-go is at level 1, not level 2',
    });
    const c = check(
      replace(hands, at11, {
        ...eleventh,
        record: { ...eleventh.record, stakes: sitAndGoStakes(1) },
      }),
    );
    expect(c.problems).toBe(1);
    expect(c.first?.message).toBe(
      "hand 11 of the sit-and-go plays 20/40 (blinds 10/20), not level 2's 30/60 (blinds 15/30)",
    );

    // (e) the winner's final stack is 10 short at a finish.
    const finish = hands.findIndex((hand) => alive(hand) === 1);
    const won = hands[finish] as PlayedHand;
    const winner = won.final.players.find((p) => p.stack > 0);
    expect(winner?.stack).toBe(3000);
    const short = won.final.players.map((p) => (p === winner ? { ...p, stack: p.stack - 10 } : p));
    const e = check(replace(hands, finish, { ...won, final: { ...won.final, players: short } }));
    expect(e.problems).toBe(1);
    expect(e.finished).toBe(clean.finished - 1);
    expect(e.first).toEqual({
      handNumber: finish + 1,
      replayCode: won.record.replayCode,
      message: `the sit-and-go ended with seat ${winner?.seat} holding 2990 of 3000 chips`,
    });

    // (d) a busted seat dealt in again at size 3.
    const three = play({ hands: 100, seed: 1000403, size: 3, game: 'sng', lineUp: 'Mixed' });
    expect(check(three).problems).toBe(0);
    const later = three.findIndex((hand) => hand.record.seats.length === 2);
    const refilled = three[later] as PlayedHand;
    const bustSeat = [1, 2, 3].find((s) => !refilled.record.seats.some((c) => c.seat === s));
    const seats = [...refilled.record.seats, { seat: bustSeat as number, stack: 100 }].sort(
      (x, y) => x.seat - y.seat,
    );
    const d = check(replace(three, later, { ...refilled, record: { ...refilled.record, seats } }));
    expect(d.problems).toBe(1);
    expect(d.first?.message).toBe(
      `seat ${bustSeat} busted earlier in the sit-and-go but is dealt into hand ${sngHands(three)[later]}`,
    );

    // A violation restarts the table; the next hand starts a new sit-and-go with no problem.
    const broken = play({ hands: 60, seed: 1000402, size: 2, game: 'sng', lineUp: 'Mixed' }, 40);
    const bad = broken.findIndex((hand) => hand.violations > 0);
    expect(bad).toBeGreaterThan(0);
    expect(sngHands(broken)[bad]).toBeGreaterThan(1);
    const restarted = check(broken);
    expect(restarted.problems).toBe(0);
    expect(restarted.started).toBe(sngHands(broken).filter((h) => h === 1).length);
    expect(check(broken.slice(0, bad + 2)).started).toBe(
      check(broken.slice(0, bad + 1)).started + 1,
    );

    // Cash hands are ignored.
    expect(check(play({ hands: 20, seed: 1, size: 2 })).started).toBe(0);
  });

  it('formatSitAndGoLines prints the tally and the first problem', () => {
    const tally = { started: 3, finished: 2, problems: 0, first: null };
    expect(formatSitAndGoLines(tally)).toBe(
      'Sit-and-gos: 3 started, 2 ended with one player holding all the chips, 0 structure problems\n',
    );
    const code = '0123456789abcdef0123456789abcdef';
    expect(
      formatSitAndGoLines({
        ...tally,
        problems: 1,
        first: { handNumber: 7, replayCode: code as ReplayCode, message: 'boom' },
      }),
    ).toBe(
      'Sit-and-gos: 3 started, 2 ended with one player holding all the chips, 1 structure problems\n' +
        `First sit-and-go problem: hand 7, replay code ${code}: boom\n`,
    );
  });
});
