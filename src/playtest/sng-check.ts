// The sit-and-go structure check of a playtest run (TASK-5.10): 1,500 starting chips, the level for each hand
// number, no busted seat dealt in again and one player holding every chip at the end (REQ-008.1, .3, .4).
import type { ReplayCode } from '../engine/deck';
import { SIT_AND_GO_STARTING_CHIPS, sitAndGoLevel, sitAndGoStakes } from '../engine/sit-and-go';
import type { PlayedHand } from './runner';

export interface SitAndGoProblem {
  readonly handNumber: number;
  readonly replayCode: ReplayCode;
  readonly message: string;
}
export interface SitAndGoTally {
  /** Sit-and-gos dealt at least one hand. */
  readonly started: number;
  /** Sit-and-gos that ended with one seat holding size × 1500 chips. */
  readonly finished: number;
  /** Hands with at least one structure problem. */
  readonly problems: number;
  readonly first: SitAndGoProblem | null;
}

/** Checks the sit-and-go hands of a run one at a time; keeps O(size) state. Cash hands are ignored. */
export class SitAndGoCheck {
  private started = 0;
  private finished = 0;
  private problems = 0;
  private first: SitAndGoProblem | null = null;
  private prev: PlayedHand | null = null;
  private busted = new Set<number>();
  private handInSng = 0;

  add(hand: PlayedHand): void {
    const { record, final } = hand;
    if (record.game !== 'sng') return;
    const prev = this.prev;
    const fresh =
      prev === null ||
      prev.violations > 0 ||
      prev.final.result === null ||
      prev.final.players.filter((p) => p.stack > 0).length < 2;
    const messages: string[] = [];
    if (fresh) {
      this.started += 1;
      this.handInSng = 1;
      this.busted = new Set();
      for (let s = 1; s <= record.size; s++) {
        const seat = record.seats.find((c) => c.seat === s);
        if (seat === undefined) {
          messages.push(`seat ${s} is not dealt into the first hand of the sit-and-go`);
        } else if (seat.stack !== SIT_AND_GO_STARTING_CHIPS) {
          messages.push(
            `seat ${s} starts the sit-and-go with ${seat.stack} chips, not ${SIT_AND_GO_STARTING_CHIPS}`,
          );
        }
      }
    } else {
      this.handInSng += 1;
      const h = this.handInSng;
      for (const { seat } of record.seats) {
        if (this.busted.has(seat)) {
          messages.push(
            `seat ${seat} busted earlier in the sit-and-go but is dealt into hand ${h}`,
          );
        }
      }
      for (const { seat, stack } of prev.final.players) {
        if (stack > 0 && !record.seats.some((c) => c.seat === seat)) {
          messages.push(
            `seat ${seat} has ${stack} chips but is not dealt into hand ${h} of the sit-and-go`,
          );
        }
      }
    }
    const h = this.handInSng;
    const want = sitAndGoLevel(h);
    if (record.level !== want) {
      messages.push(
        `hand ${h} of the sit-and-go is at level ${record.level ?? 'none'}, not level ${want}`,
      );
    } else {
      const got = record.stakes;
      const exp = sitAndGoStakes(want);
      if (
        got.smallBlind !== exp.smallBlind ||
        got.bigBlind !== exp.bigBlind ||
        got.smallBet !== exp.smallBet ||
        got.bigBet !== exp.bigBet
      ) {
        messages.push(
          `hand ${h} of the sit-and-go plays ${got.smallBet}/${got.bigBet} (blinds ${got.smallBlind}/${got.bigBlind}), not level ${want}'s ${exp.smallBet}/${exp.bigBet} (blinds ${exp.smallBlind}/${exp.bigBlind})`,
        );
      }
    }
    if (hand.violations === 0 && final.result !== null) {
      for (const { seat, stack } of final.players) if (stack === 0) this.busted.add(seat);
      const left = final.players.filter((p) => p.stack > 0);
      if (left.length === 1) {
        const [winner] = left as [(typeof left)[number]];
        const total = SIT_AND_GO_STARTING_CHIPS * record.size;
        if (winner.stack === total) this.finished += 1;
        else {
          messages.push(
            `the sit-and-go ended with seat ${winner.seat} holding ${winner.stack} of ${total} chips`,
          );
        }
      }
    }
    if (messages.length > 0) {
      this.problems += 1;
      this.first ??= {
        handNumber: hand.number,
        replayCode: record.replayCode,
        message: messages[0] as string,
      };
    }
    this.prev = hand;
  }

  tally(): SitAndGoTally {
    return {
      started: this.started,
      finished: this.finished,
      problems: this.problems,
      first: this.first,
    };
  }
}

/** "Sit-and-gos: …\n" plus "First sit-and-go problem: …\n" when problems > 0. */
export function formatSitAndGoLines(tally: SitAndGoTally): string {
  const line = `Sit-and-gos: ${tally.started} started, ${tally.finished} ended with one player holding all the chips, ${tally.problems} structure problems\n`;
  const { first } = tally;
  return first === null
    ? line
    : `${line}First sit-and-go problem: hand ${first.handNumber}, replay code ${first.replayCode}: ${first.message}\n`;
}
