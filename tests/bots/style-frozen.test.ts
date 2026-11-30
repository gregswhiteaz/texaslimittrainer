import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CALLING_STATION_STYLE } from '../../src/bots/calling-station';
import { MANIAC_STYLE } from '../../src/bots/maniac';
import { ROCK_STYLE } from '../../src/bots/rock';
import { parseStyle, type BotStyleData, type MixedSpot } from '../../src/bots/style';
import { TAG_STYLE } from '../../src/bots/tag';
import { REPO_ROOT } from '../support/sandbox';

const FIXED = 'Bot style data is fixed for the session (REQ-029.1)';
const STYLES: readonly [string, BotStyleData][] = [
  ['tag.json', TAG_STYLE],
  ['calling-station.json', CALLING_STATION_STYLE],
  ['maniac.json', MANIAC_STYLE],
  ['rock.json', ROCK_STYLE],
];

type Raw = Record<string, unknown>;
const readRaw = (file: string): Raw =>
  JSON.parse(readFileSync(join(REPO_ROOT, 'src/bots/styles', file), 'utf8')) as Raw;

describe('TASK-6.14 parsed style data is fixed (REQ-029.1)', () => {
  it('parsed styles are deeply frozen', () => {
    for (const [, style] of STYLES) {
      expect(Object.isFrozen(style)).toBe(true);
      expect(Object.isFrozen(style.mixedSpots)).toBe(true);
      for (const spot of style.mixedSpots.values()) expect(Object.isFrozen(spot)).toBe(true);
      expect(Object.isFrozen(style.deviations)).toBe(true);
      for (const d of style.deviations) expect(Object.isFrozen(d)).toBe(true);
      if (style.startingRange !== null) {
        expect(Object.isFrozen(style.startingRange)).toBe(true);
        for (const spot of style.startingRange) {
          expect(Object.isFrozen(spot)).toBe(true);
          expect(Object.isFrozen(spot.hands)).toBe(true);
        }
      }
      if (style.postflopValue !== null) expect(Object.isFrozen(style.postflopValue)).toBe(true);

      const spots = style.mixedSpots as Map<string, MixedSpot>;
      const entries = [...spots.entries()];
      const first = entries[0];
      expect(() => spots.set('preflop-unopened', first?.[1] as MixedSpot)).toThrow(
        new TypeError(FIXED),
      );
      expect(() => spots.delete(first?.[0] ?? 'preflop-unopened')).toThrow(new TypeError(FIXED));
      expect(() => spots.clear()).toThrow(new TypeError(FIXED));
      expect([...spots.entries()]).toEqual(entries);

      const deviations = style.deviations as unknown[];
      const before = deviations.length;
      expect(() => deviations.push({})).toThrow(TypeError);
      expect(deviations).toHaveLength(before);
    }
    expect(TAG_STYLE.mixedSpots.size).toBeGreaterThan(0);

    const hands = ROCK_STYLE.startingRange?.[0]?.hands as Set<string>;
    const handList = [...hands];
    expect(() => hands.add('72o')).toThrow(new TypeError(FIXED));
    expect(() => hands.delete(handList[0] as string)).toThrow(new TypeError(FIXED));
    expect(() => hands.clear()).toThrow(new TypeError(FIXED));
    expect([...hands]).toEqual(handList);

    const description = TAG_STYLE.description;
    expect(() => {
      (TAG_STYLE as { description: string }).description = 'changed';
    }).toThrow(TypeError);
    expect(TAG_STYLE.description).toBe(description);

    const spot = [...TAG_STYLE.mixedSpots.values()][0] as { alternative: number };
    const alternative = spot.alternative;
    expect(() => {
      spot.alternative = 0.99;
    }).toThrow(TypeError);
    expect(spot.alternative).toBe(alternative);
  });

  it('freezing keeps values and reads', () => {
    for (const [file, style] of STYLES) {
      const fresh = parseStyle(readRaw(file), file);
      const again = parseStyle(readRaw(file), file);
      expect(fresh).toEqual(style);
      expect(again).toEqual(fresh);
      expect(again).not.toBe(fresh);
      expect(again.mixedSpots).not.toBe(fresh.mixedSpots);
    }

    const tagRaw = readRaw('tag.json');
    const fileSpots = tagRaw.mixedSpots as { spot: string; actions: Record<string, number> }[];
    expect(TAG_STYLE.mixedSpots.size).toBe(fileSpots.length);
    for (const entry of fileSpots) {
      const key = entry.spot as Parameters<typeof TAG_STYLE.mixedSpots.get>[0];
      expect(TAG_STYLE.mixedSpots.has(key)).toBe(true);
      expect(TAG_STYLE.mixedSpots.get(key)).toMatchObject(entry.actions);
    }
    expect([...TAG_STYLE.mixedSpots.keys()]).toEqual(fileSpots.map((e) => e.spot));
    expect(Object.keys(TAG_STYLE.mixedSpots)).toEqual([]);

    const rockRaw = readRaw('rock.json');
    const fileRange = rockRaw.startingRange as {
      position: string;
      situation: string;
      hands: string;
    }[];
    expect(ROCK_STYLE.startingRange).toHaveLength(fileRange.length);
    for (const fileSpot of fileRange) {
      const spot = ROCK_STYLE.startingRange?.find(
        (s) => s.position === fileSpot.position && s.situation === fileSpot.situation,
      );
      const fileHands = fileSpot.hands.split(/\s+/).filter((t) => t !== '');
      const hands = spot?.hands as ReadonlySet<string>;
      expect([...hands]).toEqual(fileHands);
      for (const hc of fileHands) expect(hands.has(hc)).toBe(true);
      expect(Object.keys(hands)).toEqual([]);
    }
  });
});
