import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { spotWidths } from '../../src/advice/chart-print';
import { HAND_CLASSES, type HandClass } from '../../src/advice/hand-class';
import type { ChartCell, ChartSpot, Position, PreflopChart } from '../../src/advice/preflop-chart';
import { FULL_RING_CHART, HEADS_UP_CHART } from '../../src/advice/preflop';
import { REPO_ROOT } from '../support/sandbox';

const RANKS = 'AKQJT98765432';
const CHARTS = { 'heads-up': HEADS_UP_CHART, 'full-ring': FULL_RING_CHART } as const;
type Size = keyof typeof CHARTS;

const nameOf = (spot: ChartSpot) => `${spot.position} ${spot.situation}`;
const spotNamed = (size: Size, name: string) =>
  CHARTS[size].spots.find((s) => nameOf(s) === name) as ChartSpot;
const cellOf = (spot: ChartSpot, hc: HandClass) => spot.cells[hc] as ChartCell;
const continues = (spot: ChartSpot, hc: HandClass) => cellOf(spot, hc).action !== 'fold';

const LETTER = { fold: 'F', call: 'C', raise: 'R' } as const;
const token = (cell: ChartCell) =>
  LETTER[cell.action] +
  (cell.borderline ? '*' : '') +
  (cell.alternative === null ? '' : '/' + LETTER[cell.alternative]);

/** A-4: fold 0; borderline fold 1; borderline call/raise leaning to fold (or no alternative) 2; else 3. */
function level(cell: ChartCell): number {
  if (cell.action === 'fold') return cell.borderline ? 1 : 0;
  return cell.borderline && (cell.alternative === null || cell.alternative === 'fold') ? 2 : 3;
}

/** Pairs [Y, X] where Y dominates X under A-4. Rank index 0 = A ... 12 = 2. */
function dominancePairs(): [HandClass, HandClass][] {
  const pairs: [HandClass, HandClass][] = [];
  for (let yh = 0; yh < 13; yh++) {
    for (let yl = yh + 1; yl < 13; yl++) {
      for (let xh = yh; xh < 13; xh++) {
        for (let xl = Math.max(yl, xh + 1); xl < 13; xl++) {
          if (xh === yh && xl === yl) continue;
          const y = (RANKS[yh] as string) + RANKS[yl];
          const x = (RANKS[xh] as string) + RANKS[xl];
          pairs.push([`${y}o`, `${x}o`]);
          // Suited: same high card, Y has the higher kicker, X's kicker is 6 or higher.
          if (xh === yh && xl <= RANKS.indexOf('6')) pairs.push([`${y}s`, `${x}s`]);
        }
      }
    }
  }
  return pairs;
}

function inversions(size: Size, spot: ChartSpot): string[] {
  return dominancePairs()
    .filter(([y, x]) => level(cellOf(spot, y)) < level(cellOf(spot, x)))
    .map(
      ([y, x]) =>
        `${size} ${nameOf(spot)}: ${y}:${token(cellOf(spot, y))} < ${x}:${token(cellOf(spot, x))}`,
    );
}

const REVIEWED_FR_SITUATIONS = ['unopened', 'limpers', 'raise', 'raise-and-calls'];
const isReviewed = (size: Size, spot: ChartSpot) =>
  size === 'heads-up' ||
  REVIEWED_FR_SITUATIONS.includes(spot.situation) ||
  nameOf(spot) === 'BB blind-defence';
const reviewed = (size: Size) => CHARTS[size].spots.filter((spot) => isReviewed(size, spot));

/** C-1 to C-8: [size, spot, hand, before, after]. */
const CHANGES: readonly (readonly [Size, string, HandClass, string, string])[] = [
  ['heads-up', 'BTN unopened', '94o', 'F', 'C'],
  ['heads-up', 'BTN unopened', '84o', 'F', 'C'],
  ['heads-up', 'BTN unopened', '53o', 'C', 'F'],
  ['heads-up', 'BTN unopened', '43o', 'C', 'F'],
  ['heads-up', 'BTN unopened', '63o', 'F*/C', 'F'],
  ['heads-up', 'BTN raise', '76o', 'C', 'F'],
  ['heads-up', 'BTN raise', '65o', 'C', 'F'],
  ['heads-up', 'BTN raise', '54o', 'C', 'F'],
  ['heads-up', 'BTN re-raise', '87o', 'C', 'F'],
  ['heads-up', 'BB blind-defence', '94o', 'F', 'C'],
  ['heads-up', 'BB blind-defence', '84o', 'F', 'C'],
  ['heads-up', 'BB blind-defence', '74o', 'C*/F', 'C'],
  ['heads-up', 'BB blind-defence', '53o', 'C', 'F'],
  ['heads-up', 'BB blind-defence', '43o', 'C', 'F'],
  ['full-ring', 'BTN limpers', 'QTo', 'F*/C', 'F'],
  ['full-ring', 'SB limpers', 'AQo', 'C', 'R'],
  ['full-ring', 'UTG+1 raise', 'AQo', 'F*/C', 'C*/F'],
  ['full-ring', 'BB blind-defence', '98o', 'C', 'F'],
  ['full-ring', 'BB blind-defence', '87o', 'F*/C', 'F'],
];

/** Changed spots: [size, spot, raise %, continue %] after the change. */
const WIDTHS: readonly (readonly [Size, string, number, number])[] = [
  ['heads-up', 'BTN unopened', 76.5, 88.2],
  ['heads-up', 'BTN raise', 6.2, 63.8],
  ['heads-up', 'BTN re-raise', 5.7, 56.6],
  ['heads-up', 'BB blind-defence', 19.8, 88.2],
  ['full-ring', 'BTN limpers', 11.5, 19.2],
  ['full-ring', 'SB limpers', 4.7, 16.7],
  ['full-ring', 'UTG+1 raise', 3.0, 5.1],
  ['full-ring', 'BB blind-defence', 4.2, 35.4],
];

const TEXTS: Readonly<Record<string, string>> = {
  'UTG+1 raise':
    'Facing an under-the-gun raise, the tightest range at the table, we need a very strong hand to continue. We re-raise queens or better and ace-king, treat jacks as a close re-raise, call with tens, nines and ace-queen suited, call ace-queen offsuit as a close decision, and fold the rest.',
  'SB limpers':
    'The small blind completes for half a bet, so many hands are worth seeing a flop, but we act first after it. We raise only premium hands and ace-queen, which play well out of position, and complete with pairs, suited hands and the better offsuit broadway cards.',
};

/** sha256 of the 13 JSON grid rows joined by '\n', as signed off in TASK-7.38 (qa.md Q-1 A, Q-2 A). */
const PINS: Readonly<Record<string, string>> = {
  'heads-up BTN unopened': 'd38f0c1a74af937f1409b3086fcaa6ce6e2916193428d6c44462b7aca3b44556',
  'heads-up BB limpers': '76dc451dd19931d1b76d557b0caaa819a012a49a1a685b5ece82fb5e37ad1f29',
  'heads-up BTN raise': '08bb91f2d67d36daadd4cbe68e2c782e540c38a709927de32bf4bee39d28773e',
  'heads-up BTN re-raise': 'bee47b84ab768d0ce85ff0679c6c95037c83b39e493f652e94599a2bf6757808',
  'heads-up BB re-raise': 'cbd3237d5cc60d66055f42dc9dd26cc743b68ab3f0af6680d8e327faeaafb2f5',
  'heads-up BB blind-defence': '365cc5e60f902f2742431947b5e815678136db5a5f9bcce77f6cf8669ae4bb86',
  'full-ring UTG unopened': '437bceb7101654eda26dffe78f5c3896962345806885a1d7c2f7d0c40ac6b3d8',
  'full-ring UTG+1 unopened': '2b1be00efa72ff7002ebb26901927f77903da8d8441549a191a540741c525ee3',
  'full-ring MP unopened': 'b8d82fba1330e70e6be53d0f29d9e9d59e7b17a192724ca80044148036ca2eb4',
  'full-ring LJ unopened': 'd4aa8709051a91e10a245657d38dbee4a3cf339592e935d5a5a81e132ef3a9d9',
  'full-ring HJ unopened': 'ad6f95baaabd9bad4f5ce05a4d5be83dc546bf9f1e3e02da11aa068a992fe14d',
  'full-ring CO unopened': 'b19a3f043057dc0a0412940b4f5e7f1afc629d819e5ca3c4d09156ebbc442d7a',
  'full-ring BTN unopened': '792a66a1af5b4514a707e11ca3d5792535cf73953c708512f13d8cc296e5a440',
  'full-ring SB unopened': '76e60eba1facc1bef464f3172a93195acc4da565750b9f658628132d242f4799',
  'full-ring UTG+1 limpers': 'bedc39f5dd678f7d602f7efb41b9756ca9e3bb963c0d030250484f8799eb18aa',
  'full-ring MP limpers': 'edae2d08513045f2717216a50b3f5c1c825aa07e7e833ccec545e45280a57e30',
  'full-ring LJ limpers': '31bc074f9985b572ba1a76bd722406bedda1512ba53662368b08e6518f92322b',
  'full-ring HJ limpers': 'b60d60cb9c3ab8e5391683c7e3cb913a795ae2b7d06313cc91db702fc9bdce60',
  'full-ring CO limpers': 'e260b4eba66f3fac7bb0b89f66cbe75895f2844a0a3a9f0b636f59200d337548',
  'full-ring BTN limpers': '87a6d839def6fe732a7f13e39ea9a2f4f226b31b7cf99ab6ee1ad7f39f852ad4',
  'full-ring SB limpers': 'c319b1c279653fe41b318e2a308b65d923d6be981578cf61d55b007c3d450b37',
  'full-ring BB limpers': 'bc862b5ca144392604e392d3370ed959ceede686897da6269eaaef49b6788492',
  'full-ring UTG raise': 'c0c7df12660a3cf1d23de55222151ca42ed7309336b79be541ffe3c436f7a972',
  'full-ring UTG+1 raise': '961bb8e825c056055363ab6b403dd5b20ec863d425763eca12f629705eb152a4',
  'full-ring MP raise': '961bb8e825c056055363ab6b403dd5b20ec863d425763eca12f629705eb152a4',
  'full-ring LJ raise': 'f85cba971b47c6965c2a33a525f2da46b1a197d81a3c46446d442147f9dbe4eb',
  'full-ring HJ raise': '3f941382bfd95d1c2fb3eeeaaf813c8d6e2a05b246ba08c04b459f992543d01a',
  'full-ring CO raise': 'd639789246334f0eef1260dc45044e19e62c49d97bd8ad77d9279e8a45bcb994',
  'full-ring BTN raise': '9268bb7f171d60b5309c9ae9e22c033e0ec51a9eab96a44620d112b5cfd5b4f2',
  'full-ring UTG raise-and-calls':
    'ac1fbfc9ee32b4ee55f792022dec17a48e5ad349c986e53ad19b61d12297c843',
  'full-ring UTG+1 raise-and-calls':
    'f28b3f8caace6596959a123859b9145f10d4037610a1a23dea7bc88389e68cf6',
  'full-ring MP raise-and-calls':
    'a5576b2e986d058a5a9ef30bfa41b510218e985e845dd97922f62e240fd9149c',
  'full-ring LJ raise-and-calls':
    'bd457d7de2a37d8f95e0f1426fb474596d4dcdcc9579f1e4dffea26f2db15ddd',
  'full-ring HJ raise-and-calls':
    '4bc7a22301141a54b3c720f678d6fcf18a799074e5a1600f496368f108fdcf20',
  'full-ring CO raise-and-calls':
    'de5cc22012407fb4edda1203caa3c688bb4e9711951b5f9d54e0d6e0bdf42e9f',
  'full-ring BTN raise-and-calls':
    'd44618be71f971f44757b4cfb27a93ef656ddc4027882af68d6dc23f0103324f',
  'full-ring BB blind-defence': 'bc5a8f3efc1188844a0b1f1370bf191291f477647b695779d371af9931fb02af',
};

describe('TASK-7.38 heads-up and full-ring chart review', () => {
  it('AC#1 the reviewed heads-up and full-ring spots have no dominance inversions', () => {
    expect(reviewed('heads-up')).toHaveLength(6);
    expect(reviewed('full-ring')).toHaveLength(31);
    const found = (['heads-up', 'full-ring'] as const).flatMap((size) =>
      reviewed(size).flatMap((spot) => inversions(size, spot)),
    );
    expect(found).toEqual([]);
  });

  it('AC#1 an earlier full-ring seat never continues wider than a later one', () => {
    const seats: readonly Position[] = ['UTG', 'UTG+1', 'MP', 'LJ', 'HJ', 'CO', 'BTN'];
    const breaks: string[] = [];
    let compared = 0;
    for (const situation of REVIEWED_FR_SITUATIONS) {
      const spots = seats
        .map((seat) =>
          FULL_RING_CHART.spots.find((s) => s.position === seat && s.situation === situation),
        )
        .filter((s): s is ChartSpot => s !== undefined);
      for (let i = 0; i < spots.length; i++) {
        for (let j = i + 1; j < spots.length; j++) {
          const [early, late] = [spots[i] as ChartSpot, spots[j] as ChartSpot];
          compared++;
          for (const hc of HAND_CLASSES) {
            if (continues(early, hc) && !continues(late, hc)) {
              breaks.push(`${nameOf(early)} ${hc} continues but ${nameOf(late)} folds`);
            }
          }
        }
      }
    }
    expect(compared).toBe(21 + 15 + 21 + 21);
    expect(breaks).toEqual([]);
  });

  it('AC#1 each approved change is applied', () => {
    for (const [size, name, hc, before, after] of CHANGES) {
      expect(before, `${size} ${name} ${hc}`).not.toBe(after);
      expect(token(cellOf(spotNamed(size, name), hc)), `${size} ${name} ${hc}`).toBe(after);
    }
    for (const [size, name, raise, cont] of WIDTHS) {
      const { raisePct, continuePct } = spotWidths(spotNamed(size, name));
      expect(Math.abs(raisePct - raise), `${size} ${name} raise`).toBeLessThan(0.05);
      expect(Math.abs(continuePct - cont), `${size} ${name} continue`).toBeLessThan(0.05);
    }
    for (const [name, text] of Object.entries(TEXTS)) {
      expect(spotNamed('full-ring', name).justification).toBe(text);
    }
  });

  it('AC#1 the signed-off heads-up and full-ring grids are pinned', () => {
    const actual: Record<string, string> = {};
    for (const size of ['heads-up', 'full-ring'] as const) {
      const raw = JSON.parse(
        readFileSync(join(REPO_ROOT, `src/advice/charts/${size}.json`), 'utf8'),
      ) as { spots: { position: string; situation: string; grid: string[] }[] };
      const parsed: PreflopChart = CHARTS[size];
      for (const [i, spot] of raw.spots.entries()) {
        if (!isReviewed(size, parsed.spots[i] as ChartSpot)) continue;
        actual[`${size} ${spot.position} ${spot.situation}`] = createHash('sha256')
          .update(spot.grid.join('\n'))
          .digest('hex');
      }
    }
    expect(Object.keys(PINS)).toHaveLength(37);
    expect(actual).toEqual(PINS);
  });
});
