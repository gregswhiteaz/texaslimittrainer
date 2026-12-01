import { useEffect, useLayoutEffect, useRef } from 'react';
import type { SeatNumber } from '../../engine/hand';
import type { ChipColour } from '../../table/chips';
import {
  MOTION_MS,
  NO_MOTION,
  motionPlan,
  type MotionFrame,
  type MotionKind,
} from '../../table/motion';
import type { Speed } from '../../table/session';
import { CHIP_ART } from '../theme';

const REDUCE_MOTION = '(prefers-reduced-motion: reduce)';

/** A bet marker's chips, kept for the commit after the bet is gone: ring-relative centre and colours. */
interface BetSnapshot {
  readonly x: number;
  readonly y: number;
  readonly colours: readonly ChipColour[];
}

interface Running {
  readonly animations: Set<Animation>;
  readonly ghosts: Set<HTMLElement>;
}

/** A-6: no motion where the OS asks for less, or where matchMedia / Web Animations are missing. */
function reduced(): boolean {
  return (
    typeof window.matchMedia !== 'function' ||
    typeof Element.prototype.animate !== 'function' ||
    window.matchMedia(REDUCE_MOTION).matches
  );
}

function centre(el: Element): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Ends every running table animation (finish: jump to the end state) and removes the ghosts. */
function stopAll(running: Running, how: 'finish' | 'cancel'): void {
  for (const animation of [...running.animations]) animation[how]();
  running.animations.clear();
  for (const ghost of running.ghosts) ghost.remove();
  running.ghosts.clear();
}

function snapshotBets(ring: Element, seats: readonly SeatNumber[]): Map<SeatNumber, BetSnapshot> {
  const origin = ring.getBoundingClientRect();
  const snapshot = new Map<SeatNumber, BetSnapshot>();
  for (const seat of seats) {
    const chips = ring.querySelector(
      `li[data-seat="${seat}"] > [data-part="bet"] [data-part="chips"]`,
    );
    if (chips === null) continue;
    const { x, y } = centre(chips);
    const colours = [...chips.querySelectorAll('[data-chip]')].map(
      (chip) => chip.getAttribute('data-chip') as ChipColour,
    );
    snapshot.set(seat, { x: x - origin.left, y: y - origin.top, colours });
  }
  return snapshot;
}

/** A text-free chip stack centred on `bet`, outside every locked selector (A-5). */
function ghost(bet: BetSnapshot): HTMLDivElement {
  const div = document.createElement('div');
  div.className = 'motion-chips';
  div.setAttribute('aria-hidden', 'true');
  div.setAttribute('data-motion', 'chips-to-pot');
  div.style.left = `${bet.x}px`;
  div.style.top = `${bet.y}px`;
  for (const colour of bet.colours) {
    const chip = document.createElement('span');
    chip.className = 'motion-chip';
    chip.style.backgroundColor = CHIP_ART[colour].fill;
    chip.style.borderColor = CHIP_ART[colour].edge;
    div.append(chip);
  }
  return div;
}

/**
 * Plays the deal, chips-to-pot and pot-to-winner animations over the committed table (D-1, D-2). Decoration
 * only: state is already drawn final, nothing waits on an animation, and no timer or frame callback is used
 * (A-2). `speed` is read as each animation starts.
 */
export function useTableMotion(
  ring: React.RefObject<HTMLDivElement | null>,
  frame: MotionFrame,
  speed: Speed,
): void {
  const prev = useRef<MotionFrame | null>(null);
  const bets = useRef<Map<SeatNumber, BetSnapshot>>(new Map());
  const running = useRef<Running>({ animations: new Set(), ghosts: new Set() });

  useLayoutEffect(() => {
    const plan = motionPlan(prev.current, frame);
    prev.current = frame;
    const root = ring.current;
    if (root === null || reduced()) {
      stopAll(running.current, 'finish');
      bets.current = new Map();
      return;
    }
    if (plan !== NO_MOTION) {
      const duration = MOTION_MS[speed];
      const play = (
        el: Element,
        id: MotionKind,
        keyframes: Keyframe[],
        extra: KeyframeAnimationOptions = {},
        onEnd?: () => void,
      ): void => {
        const animation = el.animate(keyframes, { id, duration, easing: 'ease-out', ...extra });
        running.current.animations.add(animation);
        const end = (): void => {
          running.current.animations.delete(animation);
          onEnd?.();
        };
        animation.addEventListener('finish', end);
        animation.addEventListener('cancel', end);
      };
      const felt = root.querySelector('.table-felt');
      const pot = root.querySelector('.table-felt > .table-pot, .table-felt > .table-pots');
      const deal = (cards: readonly Element[]): void => {
        if (felt === null) return;
        const from = centre(felt);
        for (const card of cards) {
          const at = centre(card);
          play(card, 'deal', [
            { translate: `${from.x - at.x}px ${from.y - at.y}px`, scale: 0.5 },
            { translate: '0 0', scale: 1 },
          ]);
        }
      };
      if (plan.holeCards) deal([...root.querySelectorAll('ul[aria-label="Seats"] svg[data-card]')]);
      if (plan.boardFrom !== null) {
        deal([...root.querySelectorAll('.table-board > svg[data-card]')].slice(plan.boardFrom));
      }
      if (pot !== null) {
        const to = centre(pot);
        const origin = root.getBoundingClientRect();
        for (const seat of plan.chipsToPot) {
          const bet = bets.current.get(seat);
          if (bet === undefined) continue;
          const div = ghost(bet);
          root.append(div);
          running.current.ghosts.add(div);
          const shift = `${to.x - origin.left - bet.x}px ${to.y - origin.top - bet.y}px`;
          play(
            div,
            'chips-to-pot',
            [
              { translate: '0 0', opacity: 1 },
              { translate: shift, opacity: 1, offset: 0.8 },
              { translate: shift, opacity: 0 },
            ],
            {},
            () => {
              div.remove();
              running.current.ghosts.delete(div);
            },
          );
        }
        const wait: KeyframeAnimationOptions =
          plan.chipsToPot.length > 0 ? { delay: duration, fill: 'backwards' } : {};
        for (const seat of plan.potToWinner) {
          const won = root.querySelector(`li[data-seat="${seat}"] > [data-part="won"]`);
          if (won === null) continue;
          const at = centre(won);
          play(
            won,
            'pot-to-winner',
            [{ translate: `${to.x - at.x}px ${to.y - at.y}px` }, { translate: '0 0' }],
            wait,
          );
        }
      }
    }
    bets.current = frame.bets.length === 0 ? new Map() : snapshotBets(root, frame.bets);
  });

  useEffect(() => {
    const current = running.current;
    if (typeof window.matchMedia !== 'function') return () => stopAll(current, 'cancel');
    const query = window.matchMedia(REDUCE_MOTION);
    const onChange = (): void => {
      if (query.matches) stopAll(current, 'finish');
    };
    query.addEventListener('change', onChange);
    return () => {
      query.removeEventListener('change', onChange);
      stopAll(current, 'cancel');
    };
  }, []);
}
