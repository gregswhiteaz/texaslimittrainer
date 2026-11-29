import { execFile } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT, sandboxEnv } from '../support/sandbox';

const TEST_TIMEOUT_MS = 120_000;
const REPLAY_CODE = '0123456789abcdef0123456789abcdef';
const ROW =
  /^Bot: (.+), (TAG|Calling station|Maniac|Rock), seat (\d+), (\d+) hands, (-?\d+\.\d\d) BB\/100, 95% CI (?:(-?\d+\.\d\d) to (-?\d+\.\d\d)|n\/a)$/;

interface Run {
  status: number | null;
  /** stdout without npm's `> name@version script` header lines. */
  stdout: string;
  stderr: string;
}

function playtest(args: string[]): Promise<Run> {
  return new Promise((resolve) => {
    execFile(
      'npm',
      ['run', 'playtest', '--', ...args],
      { cwd: REPO_ROOT, env: sandboxEnv(), encoding: 'utf8', timeout: TEST_TIMEOUT_MS },
      (error, stdout, stderr) => {
        const lines = stdout.split('\n');
        const start = lines.findIndex((line) => line !== '' && !line.startsWith('>'));
        const code = error === null ? 0 : typeof error.code === 'number' ? error.code : null;
        resolve({
          status: code,
          stdout: start < 0 ? '' : lines.slice(start).join('\n'),
          stderr,
        });
      },
    );
  });
}

describe('playtest --lineup with one style per seat', () => {
  it(
    'a per-seat list seats each listed style with preset names',
    async () => {
      const list = 'tag,maniac,rock,calling-station,maniac,tag';
      const args = ['--hands', '300', '--size', '6', '--seed', '42', '--lineup', list];
      const [run, again] = await Promise.all([playtest(args), playtest(args)]);
      expect(run.status).toBe(0);
      expect(run.stdout).toContain(`Options: --hands 300 --seed 42 --size 6 --lineup ${list}\n`);
      expect(run.stdout).toContain(
        `Line-up: ${list}, seat 1 plays the user, seat 2 Ava (Maniac), seat 3 Ben (Rock), seat 4 Cal (Calling station), seat 5 Dee (Maniac), seat 6 Eli (TAG)\n`,
      );
      const rows = run.stdout
        .split('\n')
        .filter((line) => line.startsWith('Bot: '))
        .map((line) => ROW.exec(line));
      expect(rows.every((row) => row !== null)).toBe(true);
      const styles = ['TAG', 'Maniac', 'Rock', 'Calling station', 'Maniac', 'TAG'];
      for (const row of rows) {
        expect(row?.[2]).toBe(styles[Number(row?.[3]) - 1]);
      }
      const user = rows.filter((row) => row?.[1] === 'User');
      expect(user.map((row) => [row?.[2], row?.[3], row?.[4]])).toEqual([['TAG', '1', '300']]);
      expect(run.stdout).toMatch(/^Bots replaced: \d+$/m);
      expect(run.stdout).toContain('Hands played: 300\n');
      expect(run.stdout).toContain('Invariant violations: 0\n');
      expect(again).toEqual(run);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'an unknown token or a wrong seat count prints the tokens and seat count and exits non-zero',
    async () => {
      const cases: [string, number][] = [
        ['tag,joker,rock,rock,rock,rock', 6],
        ['tag,maniac,maniac', 6],
        ['tag,rock,rock,rock,rock,rock,rock', 6],
        ['tag,TAG', 2],
        ['tag', 2],
        ['rock,rock,rock', 3],
      ];
      const runs = await Promise.all(
        cases.flatMap(([list, size]) => [
          playtest(['--size', String(size), '--lineup', list]),
          playtest(['--replay-code', REPLAY_CODE, '--size', String(size), '--lineup', list]),
        ]),
      );
      runs.forEach((run, i) => {
        const size = (cases[Math.floor(i / 2)] as [string, number])[1];
        expect(run.status).toBe(2);
        expect(
          run.stderr.startsWith(
            `Error: --lineup with one style per seat needs exactly ${size} styles for --size ${size},`,
          ),
        ).toBe(true);
        for (const token of ['tag', 'calling-station', 'maniac', 'rock']) {
          expect(run.stderr).toContain(token);
        }
        expect(run.stdout).not.toContain('Hands played:');
        expect(run.stdout).not.toContain('Hand 1:');
      });
    },
    TEST_TIMEOUT_MS,
  );
});
