// TASK-16.2: the playtest records why each bot bet or raised (value or a bluff rule); nothing reaches the app.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { decideStyle } from '../../src/bots/decide';
import { decideTag } from '../../src/bots/tag';
import { botDecisionSeed, botRandom } from '../../src/engine/bot-random';
import { replayCodeFromWords } from '../../src/engine/deck';
import type { Action } from '../../src/engine/hand';
import { checkStep } from '../../src/engine/invariants';
import type { PlayerView } from '../../src/engine/player-view';
import { BET_REASONS, betRecord, type BetRecord } from '../../src/playtest/bet-record';
import { runPlaytest, type PlayedHand } from '../../src/playtest/runner';
import { openHandStore } from '../../src/storage/hand-store';
import { handleAdviceRequest, type AdviceRequest } from '../../src/table/advice-service';
import { handRecord, parseHandRecord, type HandRecord } from '../../src/table/hand-record';
import {
  applyBotDecision,
  applyUserAction,
  botTurn,
  completedHand,
  dealHand,
  nextStep,
  seatSession,
  userActions,
  type TableState,
} from '../../src/table/session';

const TIMEOUT_MS = 60_000;
const BLUFF_HAND = 790;

interface Run {
  readonly hands: PlayedHand[];
  readonly records: BetRecord[];
  /** The view each record's bet was decided on. */
  readonly views: Map<BetRecord, PlayerView>;
  readonly violations: number;
}

let cached: Run | undefined;
/** The 1,000-hand Mixed 6-max run (seed 42), with every bet record and the view it was decided on. */
function mixedRun(): Run {
  if (cached !== undefined) return cached;
  const hands: PlayedHand[] = [];
  const records: BetRecord[] = [];
  const views = new Map<BetRecord, PlayerView>();
  let pending: BetRecord | null = null;
  const summary = runPlaytest(
    { hands: 1000, seed: 42, size: 6, lineUp: 'Mixed' },
    (hand) => hands.push(hand),
    {
      onBet: (record) => {
        records.push(record);
        pending = record;
      },
      onAction: (step, view) => {
        if (pending !== null) views.set(pending, view as PlayerView);
        pending = null;
        return checkStep(step);
      },
    },
  );
  cached = { hands, records, views, violations: summary.violations };
  return cached;
}

function bluffHandRecords(): BetRecord[] {
  return mixedRun().records.filter((r) => r.hand === BLUFF_HAND);
}

function riverBluffRecord(): BetRecord {
  const found = bluffHandRecords().find((r) => r.seat === 6 && r.street === 'river');
  if (found === undefined) throw new Error('No river record for seat 6');
  return found;
}

const SESSION = '0123456789abcdef0123456789abcdef';

interface AppHand {
  readonly table: TableState;
  readonly requests: AdviceRequest[];
  readonly responses: unknown[];
  readonly views: PlayerView[];
  /** Bot river bets whose unseeded decideTag is a check. */
  readonly riverBluffs: number;
}

/** Plays the D-3 hand as the app does: bots through the worker's handler, the user checking or calling. */
function appHand(): AppHand {
  let table = dealHand(seatSession(), replayCodeFromWords([6, 7, 2, 1]));
  const requests: AdviceRequest[] = [];
  const responses: unknown[] = [];
  const views: PlayerView[] = [];
  let riverBluffs = 0;
  for (let guard = 0; guard < 500 && nextStep(table) !== 'done'; guard++) {
    if (nextStep(table) === 'bot') {
      const turn = botTurn(table);
      const request: AdviceRequest = {
        id: requests.length + 1,
        kind: 'bot',
        view: turn.view,
        style: turn.style,
        seed: turn.seed,
      };
      requests.push(request);
      views.push(turn.view);
      const response = handleAdviceRequest(request);
      if (!response.ok) throw new Error(response.error.message);
      responses.push(response.value);
      const action = response.value as Action;
      if (
        turn.view.street === 'river' &&
        action.type === 'bet' &&
        decideTag(turn.view).type === 'check'
      ) {
        riverBluffs++;
      }
      table = applyBotDecision(table, turn, action);
    } else if (nextStep(table) === 'user') {
      const actions = userActions(table);
      const pick =
        actions.find((a) => a.type === 'check') ?? actions.find((a) => a.type === 'call');
      if (pick === undefined) throw new Error('No check or call offered');
      table = applyUserAction(table, pick);
    } else {
      throw new Error(`Unexpected step ${nextStep(table)}`);
    }
  }
  return { table, requests, responses, views, riverBluffs };
}

function savedRecord(table: TableState): HandRecord {
  const done = completedHand(table);
  if (done === null) throw new Error('Hand not complete');
  return handRecord(done, {
    sessionId: SESSION,
    handNumber: 1,
    config: table.config,
    completedAt: new Date(Date.UTC(2026, 11, 14)),
  });
}

async function storedRecord(record: HandRecord): Promise<HandRecord | null> {
  const store = openHandStore(new IDBFactory());
  await store.add(record);
  return store.get(record.sessionId, record.handNumber);
}

function allKeys(value: unknown, into = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) allKeys(item, into);
  } else if (typeof value === 'object' && value !== null) {
    for (const [key, item] of Object.entries(value)) {
      into.add(key);
      allKeys(item, into);
    }
  }
  return into;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const sorted = (keys: Iterable<string>) => [...keys].sort();
const REASON_KEY =
  /bluff|reason|valueDecision|foldChance|breakEven|handClass|liveOpponents|betsOnStreet/i;

describe('TASK-16.2 playtest bet records', () => {
  it(
    "AC#1 a TAG river bluff is recorded as river bluff and another bot's flop bet as value",
    () => {
      const records = bluffHandRecords();
      const river = riverBluffRecord();
      expect(river.action).toEqual({ seat: 6, type: 'bet', amount: 8 });
      expect(river.reason).toBe('river bluff');
      expect(river.style).toBe('TAG');
      const flop = records.find((r) => r.seat === 4 && r.street === 'flop');
      // TASK-16.3: seat 6 (TAG) now c-bets the flop first, so seat 4's first flop record is a raise.
      expect(flop?.action).toEqual({ seat: 4, type: 'raise', amount: 8 });
      expect(flop?.reason).toBe('value');
      expect(flop?.style).toBe('Maniac');
      const view = mixedRun().views.get(river) as PlayerView;
      expect(decideTag(view).type).toBe('check');
    },
    TIMEOUT_MS,
  );

  it(
    'AC#2 every bot bet and raise has exactly one record with one reason',
    () => {
      const { hands, records, views, violations } = mixedRun();
      expect(violations).toBe(0);
      expect(hands).toHaveLength(1000);
      const byKey = new Map(records.map((r) => [`${r.hand}:${r.actionNumber}`, r]));
      expect(byKey.size).toBe(records.length);
      let expected = 0;
      for (const hand of hands) {
        hand.record.actions.forEach((action, i) => {
          const seat = hand.lineUp?.[action.seat - 1];
          if ((action.type !== 'bet' && action.type !== 'raise') || seat?.kind !== 'bot') return;
          expected++;
          const record = byKey.get(`${hand.number}:${i + 1}`);
          expect(record?.seat).toBe(action.seat);
          expect(record?.action).toEqual(action);
        });
      }
      expect(records).toHaveLength(expected);
      for (const record of records) {
        expect(BET_REASONS).toContain(record.reason);
        expect(record.seat).not.toBe(1);
        // SPEC-08: the action-only decision on the recorded view plays the recorded action.
        const view = views.get(record) as PlayerView;
        const code = (hands[record.hand - 1] as PlayedHand).record.replayCode;
        const random = botRandom(botDecisionSeed(code, view));
        expect(decideStyle(view, record.style, random)).toEqual(record.action);
      }
      expect(records.some((r) => r.reason === 'river bluff')).toBe(true);
      expect(records.some((r) => r.reason === 'value')).toBe(true);
    },
    TIMEOUT_MS,
  );

  it(
    'AC#3 a river bluff record holds the audit fields and a semi-bluff record has no fold chance',
    () => {
      const river = riverBluffRecord();
      expect(river).toMatchObject({
        hand: 790,
        actionNumber: 19,
        seat: 6,
        style: 'TAG',
        street: 'river',
        action: { seat: 6, type: 'bet', amount: 8 },
        reason: 'river bluff',
        handClass: 'air',
        liveOpponents: 2,
        betsOnStreet: 0,
        checkedThisStreet: false,
        valueDecision: 'check',
      });
      const final = (mixedRun().hands[BLUFF_HAND - 1] as PlayedHand).final;
      const at = final.actions.findIndex(
        (a) => a.street === 'river' && a.seat === 6 && a.type === 'bet',
      );
      const potBefore = final.actions.slice(0, at).reduce((sum, a) => sum + a.added, 0);
      // TASK-16.3: the flop c-bet grows the river pot (was 86, 8 / 94, 17 / 105).
      expect(potBefore).toBe(98);
      expect(river.breakEvenFoldRate).toBeCloseTo(8 / (potBefore + 8), 9);
      expect(river.breakEvenFoldRate).toBeCloseTo(8 / 106, 9);
      expect(river.foldChance).toBeCloseTo(13 / 98, 9);
      expect(river.foldChance as number).toBeGreaterThanOrEqual(river.breakEvenFoldRate as number);

      const view = mixedRun().views.get(river) as PlayerView;
      const semi = betRecord(790, 19, {
        view,
        style: 'TAG',
        decision: {
          action: river.action,
          value: { seat: 6, type: 'check' },
          bluff: { reason: 'semi-bluff', breakEvenFoldRate: 0.2 },
        },
      });
      expect(semi).toEqual({
        ...river,
        reason: 'semi-bluff',
        breakEvenFoldRate: 0.2,
        foldChance: null,
      });
    },
    TIMEOUT_MS,
  );

  it('AC#4 a bot bluff played through the worker leaves no reason in messages, views, hand record or store', async () => {
    const { table, requests, responses, views, riverBluffs } = appHand();
    expect(riverBluffs).toBeGreaterThan(0);
    for (const request of requests) {
      expect(sorted(Object.keys(request))).toEqual(sorted(['id', 'kind', 'view', 'style', 'seed']));
    }
    for (const value of responses) {
      for (const key of Object.keys(value as object)) {
        expect(['seat', 'type', 'amount']).toContain(key);
      }
    }
    const viewKeys = sorted(
      'seat holeCards stakes button street board players pots currentBet betCount toAct actions legalActions earlierShowdowns gameType level'.split(
        ' ',
      ),
    );
    for (const view of views) expect(sorted(Object.keys(view))).toEqual(viewKeys);

    const saved = savedRecord(table);
    const stored = await storedRecord(saved);
    for (const value of [completedHand(table), saved, stored]) {
      expect(value).not.toBeNull();
      expect([...allKeys(value)].filter((key) => REASON_KEY.test(key))).toEqual([]);
    }

    const traced =
      /\b(decideStyleTraced|decideTagTraced|riverBluffTrace|StyleDecision|BluffTrace|BetRecord|BetReason|betRecord)\b/;
    const root = join(__dirname, '../../src');
    for (const file of sourceFiles(root)) {
      const relative = file.slice(root.length + 1).replaceAll('\\', '/');
      if (relative.startsWith('bots/') || relative.startsWith('playtest/')) continue;
      const text = readFileSync(file, 'utf8');
      expect(traced.test(text), relative).toBe(false);
      expect(/from\s+['"][^'"]*playtest\//.test(text), relative).toBe(false);
    }
    const service = readFileSync(join(root, 'table/advice-service.ts'), 'utf8');
    expect(service).toMatch(/import\s*\{[^}]*\bdecideStyle\b[^}]*\}\s*from\s*'\.\.\/bots\/decide'/);
  });

  it('AC#5 a saved bluff hand record has exactly the v1.1.0 fields', async () => {
    const { table, riverBluffs } = appHand();
    expect(riverBluffs).toBeGreaterThan(0);
    const saved = savedRecord(table);
    const stored = (await storedRecord(saved)) as HandRecord;
    for (const record of [saved, stored]) {
      expect(sorted(Object.keys(record))).toEqual(
        sorted(
          'sessionId handNumber completedAt replayCode gameType stake level stakes lineUp button userSeat seats userHoleCards actions decisions board shown result'.split(
            ' ',
          ),
        ),
      );
      for (const seat of record.seats) {
        expect(sorted(Object.keys(seat))).toEqual(
          sorted(['seat', 'kind', 'botId', 'name', 'style', 'startingStack']),
        );
      }
      for (const action of record.actions) {
        expect(sorted(Object.keys(action))).toEqual(
          sorted(['street', 'seat', 'type', 'amount', 'added']),
        );
      }
      expect(record.decisions.length).toBeGreaterThan(0);
      for (const decision of record.decisions) {
        expect(sorted(Object.keys(decision))).toEqual(
          sorted(
            'street action recommended alternative ruleId basis equityPct requiredEquityPct opponentBasis explanation grade hinted'.split(
              ' ',
            ),
          ),
        );
      }
    }
    expect(stored).toEqual(parseHandRecord(structuredClone(saved)));
  });
});
