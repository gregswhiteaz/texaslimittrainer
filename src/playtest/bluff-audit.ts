import { classifyCombo } from '../advice/ranges';
import {
  BLUFF_REASON,
  maxBluffOpponents,
  needsFoldChance,
  semiBluffMayRaise,
  TIE_EPSILON,
  type BluffReason,
} from '../bots/bluff';
import { CALLING_STATION_STYLE } from '../bots/calling-station';
import { MANIAC_STYLE } from '../bots/maniac';
import { ROCK_STYLE } from '../bots/rock';
import type { BluffRule, BotStyleData, StyleName } from '../bots/style';
import { TAG_STYLE } from '../bots/tag';
import type { ActionRecord, SeatNumber } from '../engine/hand';
import type { BetRecord } from './bet-record';
import type { PlayedHand } from './runner';

/** The conditions a recorded bluff is judged on (REQ-110.1-.5), in line order. */
export const AUDIT_CONDITIONS = [
  'record',
  'style-rule',
  'bluff-type',
  'hand-class',
  'live-opponents',
  'check-raise',
  'fold-chance',
  'value-decision',
] as const;
export type AuditCondition = (typeof AUDIT_CONDITIONS)[number];

export interface AuditViolation {
  readonly hand: number;
  readonly actionNumber: number;
  readonly seat: SeatNumber;
  readonly style: StyleName;
  readonly reason: BluffReason;
  readonly condition: AuditCondition;
  readonly detail: string;
}

const STYLE_DATA: Readonly<Record<StyleName, BotStyleData>> = {
  TAG: TAG_STYLE,
  'Calling station': CALLING_STATION_STYLE,
  Maniac: MANIAC_STYLE,
  Rock: ROCK_STYLE,
};
const RULE_OF = Object.fromEntries(
  Object.entries(BLUFF_REASON).map(([rule, reason]) => [reason, rule]),
) as Record<BluffReason, BluffRule>;
const BOARD_CARDS = { preflop: 0, flop: 3, turn: 4, river: 5 } as const;
/** Break-even rates within this are equal (float error in the bot's and the audit's sums). */
const RATE_TOLERANCE = 1e-9;

const isBetOrRaise = (type: string): boolean => type === 'bet' || type === 'raise';
const actionText = (a: { type: string; amount: number }): string =>
  isBetOrRaise(a.type) ? `${a.type} ${a.amount}` : a.type;
const pct = (v: number): string => `${(100 * v).toFixed(1)}%`;

/** [] for a value record; otherwise one entry per broken condition (A-6), in AUDIT_CONDITIONS order. Never
 *  throws. Per-style conditions judge the recorded style; every other condition the hand log's values. */
export function auditBluff(record: BetRecord, hand: PlayedHand): AuditViolation[] {
  if (record.reason === 'value') return [];
  const reason = record.reason;
  const found: AuditViolation[] = [];
  const add = (condition: AuditCondition, detail: string): void => {
    found.push({
      hand: record.hand,
      actionNumber: record.actionNumber,
      seat: record.seat,
      style: record.style,
      reason,
      condition,
      detail,
    });
  };

  const log = hand.final.actions;
  const player = log.filter((a) => a.type !== 'small-blind' && a.type !== 'big-blind');
  const a: ActionRecord | undefined = player[record.actionNumber - 1];
  if (a === undefined) {
    add('record', `player action ${record.actionNumber} not in the hand log`);
    return found;
  }
  const recordAction = {
    type: record.action.type,
    amount: 'amount' in record.action ? record.action.amount : 0,
  };
  if (a.seat !== record.seat) add('record', `seat recorded ${record.seat}, hand log ${a.seat}`);
  else if (a.street !== record.street) {
    add('record', `street recorded ${record.street}, hand log ${a.street}`);
  } else if (
    a.type !== recordAction.type ||
    (isBetOrRaise(a.type) && a.amount !== recordAction.amount)
  ) {
    add('record', `action recorded ${actionText(recordAction)}, hand log ${actionText(a)}`);
  }
  if (found.length > 0) return found;
  if (!isBetOrRaise(a.type)) {
    add('value-decision', `the ${reason} rule made a ${a.type}`);
    return found;
  }

  const street = a.street;
  const before = log.slice(0, log.indexOf(a));
  const onStreet = before.filter((b) => b.street === street);
  const logStyle = hand.lineUp?.[record.seat - 1]?.style ?? 'TAG';
  const holeCards = hand.final.players.find((p) => p.seat === record.seat)?.holeCards;
  const cls =
    street === 'preflop' || holeCards === undefined
      ? null
      : classifyCombo(holeCards, hand.final.board.slice(0, BOARD_CARDS[street]));
  const live = hand.final.players.filter(
    (p) => p.seat !== record.seat && !before.some((b) => b.seat === p.seat && b.type === 'fold'),
  ).length;
  const bets = onStreet.filter(
    (b) => b.type === 'big-blind' || b.type === 'bet' || b.type === 'raise',
  ).length;
  const checked = onStreet.some((b) => b.seat === record.seat && b.type === 'check');
  const raiser = log.findLast((b) => b.street === 'preflop' && b.type === 'raise')?.seat;
  const breakEven = a.added / (before.reduce((sum, b) => sum + b.added, 0) + a.added);

  const mismatch = (field: string, recorded: unknown, logged: unknown): void => {
    if (recorded !== logged) add('record', `${field} recorded ${recorded}, hand log ${logged}`);
  };
  mismatch('style', record.style, logStyle);
  mismatch('hand class', record.handClass ?? 'none', cls ?? 'none');
  mismatch('live opponents', record.liveOpponents, live);
  mismatch('bets on street', record.betsOnStreet, bets);
  mismatch('checked this street', record.checkedThisStreet, checked);
  const be = record.breakEvenFoldRate;
  if (be === null || Math.abs(be - breakEven) > RATE_TOLERANCE) {
    add(
      'record',
      `break-even fold rate recorded ${be === null ? 'none' : pct(be)}, hand log ${pct(breakEven)}`,
    );
  }

  const rule = RULE_OF[reason];
  const style = STYLE_DATA[record.style];
  if ((style.bluffs.get(rule)?.probability ?? 0) <= 0) {
    add('style-rule', `${record.style} has no ${rule} rule`);
  }
  if (reason === 'semi-bluff' && a.type === 'raise' && !semiBluffMayRaise(style)) {
    add('style-rule', `${record.style} never semi-bluff raises`);
  }

  const typeOk =
    rule === 'continuation-bet'
      ? street === 'flop' && a.type === 'bet' && bets === 0 && raiser === record.seat
      : rule === 'semi-bluff'
        ? (street === 'flop' || street === 'turn') &&
          ((bets === 0 && a.type === 'bet') || (bets === 1 && a.type === 'raise'))
        : street === 'river' && a.type === 'bet' && bets === 0;
  if (!typeOk) {
    const preflopRaise =
      rule !== 'continuation-bet'
        ? ''
        : raiser === undefined
          ? ', no preflop raise'
          : `, last preflop raise by seat ${raiser}`;
    add('bluff-type', `${street} ${a.type} after ${bets} bets on the street${preflopRaise}`);
  }

  const needs =
    rule === 'continuation-bet' ? 'air' : rule === 'semi-bluff' ? 'draw' : 'air or draw';
  const classOk =
    rule === 'continuation-bet'
      ? cls === 'air'
      : rule === 'semi-bluff'
        ? cls === 'draw'
        : cls === 'air' || cls === 'draw';
  if (!classOk) add('hand-class', `hand class ${cls ?? 'none'}, needs ${needs}`);

  const max = maxBluffOpponents(style);
  if (live > max) add('live-opponents', `${live} live opponents, at most ${max}`);

  if (checked) add('check-raise', `the seat already checked on the ${street}`);

  if (rule !== 'semi-bluff' && needsFoldChance(style, rule)) {
    const chance = record.foldChance;
    if (chance === null) add('fold-chance', 'no fold chance recorded');
    else if (chance + TIE_EPSILON < breakEven) {
      add('fold-chance', `fold chance ${pct(chance)} below break-even fold rate ${pct(breakEven)}`);
    }
  }

  if (!['check', 'call', 'fold'].includes(record.valueDecision)) {
    add('value-decision', `value decision ${record.valueDecision}, must be check, call or fold`);
  }
  return found;
}

/** `Bluff audit violation: hand <h>, player action <a>, seat <s> <style> <reason>, <condition> condition: <detail>` */
export function auditViolationText(v: AuditViolation): string {
  return `Bluff audit violation: hand ${v.hand}, player action ${v.actionNumber}, seat ${v.seat} ${v.style} ${v.reason}, ${v.condition} condition: ${v.detail}`;
}

export const MAX_LISTED_AUDIT_VIOLATIONS = 20;

/** Audits a playtest run's recorded bluffs, fed bet records (onBet) and then each PlayedHand (add). */
export class BluffAudit {
  private buffer: BetRecord[] = [];
  private count = 0;
  private readonly found: AuditViolation[] = [];

  /** Buffers one record of the hand being played (pass as PlaytestSeams.onBet). */
  readonly onBet = (record: BetRecord): void => {
    this.buffer.push(record);
  };

  /** Audits the bluffs buffered since the last add, then clears the buffer either way. A violating or abandoned
   *  hand is not audited (A-1). */
  add(hand: PlayedHand): void {
    const records = this.buffer;
    this.buffer = [];
    if (hand.violations > 0 || hand.final.result === null) return;
    for (const record of records) {
      if (record.reason === 'value') continue;
      this.count++;
      this.found.push(...auditBluff(record, hand));
    }
  }

  /** Bluff records audited. */
  get audited(): number {
    return this.count;
  }

  /** Run order. */
  violations(): readonly AuditViolation[] {
    return this.found;
  }
}

/** summary: `Bluff audit: <n> bluff(s) audited, <v> violation(s)`; violations: the first
 *  MAX_LISTED_AUDIT_VIOLATIONS texts, then `Bluff audit: <k> more violations not listed` when k > 0. */
export function bluffAuditLines(audit: BluffAudit): { summary: string; violations: string[] } {
  const all = audit.violations();
  const n = audit.audited;
  const summary = `Bluff audit: ${n} ${n === 1 ? 'bluff' : 'bluffs'} audited, ${all.length} ${all.length === 1 ? 'violation' : 'violations'}`;
  const violations = all.slice(0, MAX_LISTED_AUDIT_VIOLATIONS).map(auditViolationText);
  const more = all.length - MAX_LISTED_AUDIT_VIOLATIONS;
  if (more > 0) violations.push(`Bluff audit: ${more} more violations not listed`);
  return { summary, violations };
}
