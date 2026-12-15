import type { Action } from '../engine/hand';
import type { PlayerView } from '../engine/player-view';
import { adviceOptions, recommend, type RecommendOptions } from '../advice/recommend';
import { bluffTrace, type StyleDecision } from './bluff';
import { drawDeviation, findDeviation, parseStyle, type BotStyleData } from './style';
import { BOT_ADVICE, BOT_EQUITY, type BotRandom } from './tag';
// The JSON import stays last: the bots import-boundary test's regex can't read past its `with` clause.
import maniac from './styles/maniac.json' with { type: 'json' };

/** The Maniac's style file, validated at import. */
export const MANIAC_STYLE: BotStyleData = parseStyle(maniac, 'maniac.json');

/** `random` is the bot's seeded generator (REQ-028.1); without it the Maniac never deviates or bluffs.
 *  `style` defaults to MANIAC_STYLE. */
export type ManiacOptions = RecommendOptions & {
  readonly random?: BotRandom;
  readonly style?: BotStyleData;
};

/**
 * The Maniac decision: the advice engine's recommended move for `view`, except where the style has a deviation
 * for the advised action, where one draw from `random` decides whether to play the deviation's aggressive action
 * instead. When that action isn't legal (capped street, no re-raise, short stack) it calls if a bet is owed, else
 * keeps the advice's move. Postflop, with `random`, that move then passes through the bluff rules (TASK-16.8).
 * Errors from recommend propagate.
 */
export function decideManiac(view: PlayerView, options: ManiacOptions = {}): Action {
  return decideManiacTraced(view, options).action;
}

/** decideManiac with its value move and the bluff rule that replaced it, if any (playtest only). */
export function decideManiacTraced(view: PlayerView, options: ManiacOptions = {}): StyleDecision {
  const street = view.street === 'preflop' ? 'preflop' : 'postflop';
  const style = options.style ?? MANIAC_STYLE;
  const advice = recommend(view, {
    ...BOT_ADVICE,
    ...adviceOptions(options),
    equity: options.equity ?? BOT_EQUITY,
  });
  if (options.random === undefined) return { action: advice.move, value: advice.move, bluff: null };
  const deviation = findDeviation(style, street, advice.action);
  const value =
    deviation === undefined || !drawDeviation(deviation.probability, options.random)
      ? advice.move
      : (view.legalActions.find((a) => a.type === deviation.instead) ??
        view.legalActions.find((a) => a.type === 'call') ??
        advice.move);
  if (advice.basis !== 'equity') return { action: value, value, bluff: null };
  return bluffTrace(view, value, style, options.random);
}
