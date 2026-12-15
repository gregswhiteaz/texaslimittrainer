import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { main } from '../../src/playtest/cli';
import { REPO_ROOT } from '../support/sandbox';

// TASK-16.16 (REQ-110.10): seeded Mixed playtests record bot bluffs in cash and Sit & Go at every
// table size from 2 to 10. The literal 5,000-hand runs are only in the opt-in slow group (D-1, A-2).

const SLOW = process.env.TLH_SLOW_TESTS === '1';
const HANDS = SLOW ? 5_000 : 300;
const TEST_TIMEOUT_MS = 60_000;
const SLOW_TIMEOUT_MS = 180_000;
const SIZES = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const BLUFF_LINE =
  /^Bluffs: [^,]+, continuation-bet bluffs (\d+), semi-bluffs (\d+), river bluffs (\d+),/;

function capture(argv: string[]) {
  let out = '';
  const code = main(argv, { out: (t) => (out += t), err: () => undefined });
  return { code, out };
}

/** The sum of continuation-bet, semi- and river bluffs over every `Bluffs:` line (A-1). */
function botBluffs(out: string): number {
  const matches = out
    .split('\n')
    .map((line) => BLUFF_LINE.exec(line))
    .filter((m) => m !== null);
  expect(matches.length).toBeGreaterThan(0);
  return matches.reduce((sum, m) => sum + Number(m[1]) + Number(m[2]) + Number(m[3]), 0);
}

function expectBluffsAt(game: 'cash' | 'sng', size: number): void {
  const { code, out } = capture([
    '--game',
    game,
    '--lineup',
    'mixed',
    '--seed',
    '42',
    '--hands',
    String(HANDS),
    '--size',
    String(size),
  ]);
  expect(code).toBe(0);
  const lines = out.split('\n');
  expect(lines).toContain(`Hands played: ${HANDS}`);
  expect(lines).toContain('Invariant violations: 0');
  expect(botBluffs(out)).toBeGreaterThanOrEqual(1);
}

describe('AC#1 cash Mixed playtests record at least 1 bot bluff at every table size from 2 to 10', () => {
  for (const size of SIZES) {
    it(
      `${size} seats`,
      () => expectBluffsAt('cash', size),
      SLOW ? SLOW_TIMEOUT_MS : TEST_TIMEOUT_MS,
    );
  }
});

describe('AC#2 Sit & Go Mixed playtests record at least 1 bot bluff at every table size from 2 to 10', () => {
  for (const size of SIZES) {
    it(
      `${size} seats`,
      () => expectBluffsAt('sng', size),
      SLOW ? SLOW_TIMEOUT_MS : TEST_TIMEOUT_MS,
    );
  }
});

it('the 5,000-hand runs are opt-in and listed in test:slow', () => {
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
    scripts: Record<string, string>;
  };
  const slow = pkg.scripts['test:slow'] ?? '';
  expect(slow.startsWith('TLH_SLOW_TESTS=1 ')).toBe(true);
  expect(slow.split(' ')).toContain('tests/playtest/bluff-everywhere.acceptance.test.ts');
  expect(pkg.scripts.test).toBe('vitest run --coverage');
  expect(HANDS).toBe(process.env.TLH_SLOW_TESTS === '1' ? 5_000 : 300);
});
