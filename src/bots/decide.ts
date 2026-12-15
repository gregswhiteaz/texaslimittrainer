import type { Action } from '../engine/hand';
import type { PlayerView } from '../engine/player-view';
import type { StyleDecision } from './bluff';
import { decideCallingStation } from './calling-station';
import { decideManiac } from './maniac';
import { decideRock } from './rock';
import type { StyleName } from './style';
import { decideTagTraced, type BotRandom } from './tag';

/** The style's bot decision. The Rock draws nothing, so its seat ignores the generator. */
export function decideStyle(view: PlayerView, style: StyleName, random: BotRandom): Action {
  return decideStyleTraced(view, style, random).action;
}

/** decideStyle with its value move and the bluff rule that replaced it, if any (playtest only). Styles without
 *  bluff rules play their value move. */
export function decideStyleTraced(
  view: PlayerView,
  style: StyleName,
  random: BotRandom,
): StyleDecision {
  if (style === 'TAG') return decideTagTraced(view, { random });
  const action =
    style === 'Rock'
      ? decideRock(view)
      : style === 'Maniac'
        ? decideManiac(view, { random })
        : decideCallingStation(view, { random });
  return { action, value: action, bluff: null };
}
