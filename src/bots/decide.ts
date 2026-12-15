import type { Action } from '../engine/hand';
import type { PlayerView } from '../engine/player-view';
import type { StyleDecision } from './bluff';
import { decideCallingStation } from './calling-station';
import { decideManiacTraced } from './maniac';
import { decideRockTraced } from './rock';
import type { StyleName } from './style';
import { decideTagTraced, type BotRandom } from './tag';

/** The style's bot decision. */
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
  if (style === 'Maniac') return decideManiacTraced(view, { random });
  if (style === 'Rock') return decideRockTraced(view, { random });
  const action = decideCallingStation(view, { random });
  return { action, value: action, bluff: null };
}
