// TASK-16.3: an independent oracle for TAG's flop move, written from REQ-110.1/.3/.4. It never calls the c-bet code
// (continuationBetTrace, bluffTrace, decideTag), so a re-pinned test still fails if that code is wrong.
import { classifyCombo } from '../../src/advice/ranges';
import { breakEvenFoldRate, foldChance } from '../../src/bots/bluff';
import { botRandom } from '../../src/engine/bot-random';
import type { Action } from '../../src/engine/hand';
import type { PlayerView } from '../../src/engine/player-view';
// TASK-16.5: the roll is against the probability with TAG's bluff factors.
import { expectedBluffProbability } from './bluff-factor-oracle';
import tagStyle from '../../src/bots/styles/tag.json' with { type: 'json' };

const CBET_PROBABILITY = (
  tagStyle.bluffs.find((b) => b.rule === 'continuation-bet') as { probability: number }
).probability;

/** TAG's expected flop move: the legal bet in a c-bet spot when the seed's first draw is below the c-bet
 *  probability and the fold chance covers break-even; otherwise `advice`. */
export function expectedFlopMove(view: PlayerView, advice: Action, seed: number): Action {
  if (view.street !== 'flop' || advice.type !== 'check') return advice;
  let lastRaiser: number | undefined;
  let flopBet = false;
  for (const a of view.actions) {
    if (a.street === 'preflop' && a.type === 'raise') lastRaiser = a.seat;
    if (a.street === 'flop' && a.type === 'bet') flopBet = true;
  }
  const bet = view.legalActions.find((a) => a.type === 'bet');
  const opponents = view.players.filter((p) => p.seat !== view.seat && !p.folded).length;
  const spot =
    bet !== undefined &&
    !flopBet &&
    lastRaiser === view.seat &&
    classifyCombo(view.holeCards, view.board) === 'air' &&
    opponents <= 2;
  if (!spot) return advice;
  if (botRandom(seed).nextUint32() >= expectedBluffProbability(view, CBET_PROBABILITY) * 2 ** 32)
    return advice;
  return foldChance(view) + 1e-9 >= breakEvenFoldRate(view, bet) ? bet : advice;
}
