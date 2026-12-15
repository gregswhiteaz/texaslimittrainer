// TASK-16.5: an independent oracle for TAG's bluff factors, written from REQ-110.7. It never imports
// src/bots/bluff.ts, so a re-pinned test still fails if the factor code is wrong.
import { cardRank, cardSuit, RANK_CHARS, type Card } from '../../src/engine/cards';
import type { PlayerView } from '../../src/engine/player-view';
import tagStyle from '../../src/bots/styles/tag.json' with { type: 'json' };

const factorOf = (name: string): number =>
  (tagStyle.bluffFactors.find((f) => f.factor === name) as { multiplier: number }).multiplier;
const SCARE = factorOf('scare-card');
const LAST = factorOf('acting-last');

/** The ten straights' rank sets, A-2-3-4-5 up to T-J-Q-K-A, by rank character. */
const STRAIGHTS: readonly string[] = [
  'A2345',
  ...Array.from({ length: 9 }, (_, i) => RANK_CHARS.slice(i, i + 5)),
];

/** True iff the turn or river card puts a third (or later) card of its suit on the board, is an A or K higher than
 *  every earlier card, or is a new rank that leaves four board ranks within one five-rank straight. */
export function expectedScareCard(board: readonly Card[]): boolean {
  if (board.length < 4) return false;
  const card = board[board.length - 1] as Card;
  const earlier = board.slice(0, board.length - 1);
  const suited = board.filter((b) => cardSuit(b) === cardSuit(card)).length;
  const char = RANK_CHARS.charAt(cardRank(card));
  const overcard =
    (char === 'A' || char === 'K') && earlier.every((b) => cardRank(b) < cardRank(card));
  const earlierChars = new Set(earlier.map((b) => RANK_CHARS.charAt(cardRank(b))));
  const window =
    !earlierChars.has(char) &&
    STRAIGHTS.some(
      (straight) =>
        straight.includes(char) &&
        [...straight].filter((c) => c === char || earlierChars.has(c)).length >= 4,
    );
  return suited >= 3 || overcard || window;
}

/** True iff, walking clockwise from `view.seat` up to and including the button, no seat holds an opponent who
 *  has neither folded nor gone all-in. */
export function expectedActsLast(view: PlayerView): boolean {
  if (view.seat === view.button) return true;
  const top = Math.max(...view.players.map((p) => p.seat), view.button);
  for (let step = 1; step <= top; step++) {
    const seat = ((view.seat - 1 + step) % top) + 1;
    const player = view.players.find((p) => p.seat === seat);
    if (player !== undefined && !player.folded && !player.allIn) return false;
    if (seat === view.button) return true;
  }
  return true;
}

/** `probability` × tag.json's scare-card factor on a scare card × its acting-last factor when acting last, capped
 *  at 1. */
export function expectedBluffProbability(view: PlayerView, probability: number): number {
  const scare = expectedScareCard(view.board) ? SCARE : 1;
  const last = expectedActsLast(view) ? LAST : 1;
  return Math.min(1, probability * scare * last);
}
