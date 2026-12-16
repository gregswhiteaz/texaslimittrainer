// TASK-16.10: auditBluff's conditions and per-style rules on real hand logs, and BluffAudit's bookkeeping.
import { beforeAll, describe, expect, it } from 'vitest';
import type { StyleName } from '../../src/bots/style';
import type { BetRecord } from '../../src/playtest/bet-record';
import {
  auditBluff,
  BluffAudit,
  bluffAuditLines,
  type AuditViolation,
} from '../../src/playtest/bluff-audit';
import { runPlaytest, type PlayedHand } from '../../src/playtest/runner';

let records: BetRecord[] = [];
const hands = new Map<number, PlayedHand>();

beforeAll(() => {
  records = [];
  runPlaytest(
    { hands: 3_000, seed: 42, size: 6, lineUp: 'Mixed' },
    (hand) => hands.set(hand.number, hand),
    { onBet: (r) => records.push(r) },
  );
}, 240_000);

const handOf = (r: BetRecord): PlayedHand => hands.get(r.hand) as PlayedHand;
const audit = (r: BetRecord, hand: PlayedHand = handOf(r)) => auditBluff(r, hand);
const conditions = (found: readonly AuditViolation[]) => found.map((v) => v.condition);
function first(match: (r: BetRecord) => boolean): BetRecord {
  const r = records.find(match);
  expect(r).toBeDefined();
  return r as BetRecord;
}
/** `hand` with `seat` re-seated as `style`. */
function seatedAs(hand: PlayedHand, seat: number, style: StyleName): PlayedHand {
  const lineUp = (hand.lineUp ?? []).map((s) => (s.seat === seat ? { ...s, style } : s));
  return { ...hand, lineUp };
}

describe('TASK-16.10 auditBluff', () => {
  it('auditBluff judges each condition and respects the per-style rules', () => {
    const value = first((r) => r.reason === 'value');
    expect(audit(value)).toEqual([]);
    const bluffs = records.filter((r) => r.reason !== 'value');
    expect(bluffs.length).toBeGreaterThan(0);
    for (const r of bluffs) expect(audit(r), `hand ${r.hand}`).toEqual([]);
    for (const reason of ['continuation-bet bluff', 'semi-bluff', 'river bluff'] as const) {
      expect(bluffs.some((r) => r.reason === reason)).toBe(true);
    }

    // Record mismatches: one `record` line each; the conditions use the log's values.
    const river = first((r) => r.style === 'TAG' && r.reason === 'river bluff');
    const only = (r: BetRecord, detail: string) =>
      expect(audit(r)).toEqual([
        {
          hand: r.hand,
          actionNumber: r.actionNumber,
          seat: r.seat,
          style: r.style,
          reason: r.reason,
          condition: 'record',
          detail,
        },
      ]);
    const n = river.liveOpponents;
    only({ ...river, liveOpponents: n + 1 }, `live opponents recorded ${n + 1}, hand log ${n}`);
    only(
      { ...river, handClass: 'strong' },
      `hand class recorded strong, hand log ${river.handClass}`,
    );
    only(
      { ...river, betsOnStreet: 1 },
      `bets on street recorded 1, hand log ${river.betsOnStreet}`,
    );
    only(
      { ...river, checkedThisStreet: true },
      'checked this street recorded true, hand log false',
    );
    const be = river.breakEvenFoldRate as number;
    only(
      { ...river, breakEvenFoldRate: be + 0.01 },
      `break-even fold rate recorded ${(100 * (be + 0.01)).toFixed(1)}%, hand log ${(100 * be).toFixed(1)}%`,
    );
    only({ ...river, style: 'Maniac' }, 'style recorded Maniac, hand log TAG');
    only({ ...river, actionNumber: 999 }, 'player action 999 not in the hand log');
    const otherSeat = river.seat === 2 ? 3 : 2;
    only({ ...river, seat: otherSeat }, expect.stringMatching(/^seat recorded \d+, hand log \d+$/));
    only({ ...river, street: 'turn' }, 'street recorded turn, hand log river');
    const amount = 'amount' in river.action ? river.action.amount : 0;
    only(
      { ...river, action: { seat: river.seat, type: 'bet', amount: amount + 1 } },
      `action recorded bet ${amount + 1}, hand log bet ${amount}`,
    );

    // Live opponents: the Maniac may bluff into 3, other styles into 2.
    const maniac3 = first(
      (r) => r.style === 'Maniac' && r.reason === 'semi-bluff' && r.liveOpponents === 3,
    );
    expect(audit(maniac3)).toEqual([]);
    const asTag = audit({ ...maniac3, style: 'TAG' });
    expect(conditions(asTag)).toEqual(['record', 'live-opponents']);
    expect(asTag[1]?.detail).toBe('3 live opponents, at most 2');

    // Fold chance: pure bluffs only, and not the Maniac's (REQ-110.4 v1.4); ties pass.
    for (const reason of ['continuation-bet bluff', 'river bluff'] as const) {
      const maniac = first((r) => r.style === 'Maniac' && r.reason === reason);
      expect(audit({ ...maniac, foldChance: 0 }), reason).toEqual([]);
      const tag = first((r) => r.style === 'TAG' && r.reason === reason);
      const low = audit({ ...tag, foldChance: 0 });
      expect(conditions(low), reason).toEqual(['fold-chance']);
      expect(low[0]?.detail).toMatch(/^fold chance 0\.0% below break-even fold rate \d+\.\d%$/);
      expect(audit({ ...tag, foldChance: tag.breakEvenFoldRate }), reason).toEqual([]);
      const none = audit({ ...tag, foldChance: null });
      expect(conditions(none)).toEqual(['fold-chance']);
      expect(none[0]?.detail).toBe('no fold chance recorded');
    }
    const semi = first((r) => r.style === 'TAG' && r.reason === 'semi-bluff');
    expect(audit({ ...semi, foldChance: 0 })).toEqual([]);

    // Per-style rules.
    const rockSemi = first((r) => r.style === 'Rock' && r.reason === 'semi-bluff');
    const relabelled = audit({ ...rockSemi, reason: 'river bluff' });
    expect(relabelled).toContainEqual(
      expect.objectContaining({ condition: 'style-rule', detail: 'Rock has no river-bluff rule' }),
    );
    const station = audit(
      { ...river, style: 'Calling station' },
      seatedAs(handOf(river), river.seat, 'Calling station'),
    );
    expect(station.map((v) => [v.condition, v.detail])).toEqual([
      ['style-rule', 'Calling station has no river-bluff rule'],
    ]);
    const semiRaise = first(
      (r) => r.style === 'TAG' && r.reason === 'semi-bluff' && r.action.type === 'raise',
    );
    const rockRaise = audit(
      { ...semiRaise, style: 'Rock' },
      seatedAs(handOf(semiRaise), semiRaise.seat, 'Rock'),
    );
    expect(rockRaise.map((v) => [v.condition, v.detail])).toEqual([
      ['style-rule', 'Rock never semi-bluff raises'],
    ]);

    // Bluff type, hand class and check-raise, judged on the log.
    const cbet = first((r) => r.style === 'TAG' && r.reason === 'continuation-bet bluff');
    const asSemi = audit({ ...cbet, reason: 'semi-bluff' });
    expect(asSemi.map((v) => [v.condition, v.detail])).toEqual([
      ['hand-class', 'hand class air, needs draw'],
    ]);
    const semiAsCbet = audit({ ...semi, reason: 'continuation-bet bluff', foldChance: 1 });
    expect(conditions(semiAsCbet)).toContain('hand-class');

    // Value decision.
    const raised = audit({ ...river, valueDecision: 'raise' });
    expect(raised.map((v) => [v.condition, v.detail])).toEqual([
      ['value-decision', 'value decision raise, must be check, call or fold'],
    ]);

    // Summary and capped listing.
    const many = new BluffAudit();
    for (let i = 0; i < 25; i++) many.onBet({ ...river, valueDecision: 'raise' });
    many.onBet(value);
    many.add(handOf(river));
    expect(many.audited).toBe(25);
    expect(many.violations()).toHaveLength(25);
    const lines = bluffAuditLines(many);
    expect(lines.summary).toBe('Bluff audit: 25 bluffs audited, 25 violations');
    expect(lines.violations).toHaveLength(21);
    expect(lines.violations[0]).toBe(
      `Bluff audit violation: hand ${river.hand}, player action ${river.actionNumber}, seat ${river.seat} TAG river bluff, value-decision condition: value decision raise, must be check, call or fold`,
    );
    expect(lines.violations[20]).toBe('Bluff audit: 5 more violations not listed');

    const one = new BluffAudit();
    one.onBet({ ...river, valueDecision: 'raise' });
    one.add(handOf(river));
    expect(bluffAuditLines(one)).toEqual({
      summary: 'Bluff audit: 1 bluff audited, 1 violation',
      violations: [lines.violations[0]],
    });
    expect(bluffAuditLines(new BluffAudit())).toEqual({
      summary: 'Bluff audit: 0 bluffs audited, 0 violations',
      violations: [],
    });
  });

  it('violating hands are not audited', () => {
    const river = first((r) => r.style === 'TAG' && r.reason === 'river bluff');
    const hand = handOf(river);
    const bad = { ...river, valueDecision: 'raise' as const };
    const check = new BluffAudit();
    check.onBet(bad);
    check.add({ ...hand, violations: 1 });
    expect(check.audited).toBe(0);
    check.onBet(bad);
    check.add({ ...hand, final: { ...hand.final, result: null } });
    expect(check.audited).toBe(0);
    expect(check.violations()).toEqual([]);
    check.add(hand);
    expect(check.audited).toBe(0);
    check.onBet(river);
    check.add(hand);
    expect(check.audited).toBe(1);
    expect(check.violations()).toEqual([]);
  });
});
