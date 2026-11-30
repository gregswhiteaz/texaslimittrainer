import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SHORT_STACK_NOTE } from '../../src/advice/explanations';
import type { Recommendation } from '../../src/advice/recommend';
import type { HandState } from '../../src/engine/hand';
import { playerView } from '../../src/engine/player-view';
import { handleAdviceRequest } from '../../src/table/advice-service';
import { hintCard, hintInput } from '../../src/table/hint';
import type { TableState } from '../../src/table/session';
import { TableView } from '../../src/ui/table/Table';
import { CALL_ALL_IN, sitAndGoUserAt, userTurnAt } from '../support/table-scenarios';

// TASK-8.4: the hint card shows the advice's approximate label and short-stack note, each on its own line.

const noop = (): void => undefined;

/** Text content: tags and React's text separators removed, entities decoded. */
function text(html: string): string {
  return html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function hintSection(html: string): string {
  const section = /<section id="hint-card"[^>]*>(.*?)<\/section>/s.exec(html)?.[1];
  if (section === undefined) throw new Error('No hint card');
  return section;
}

/** The text of every `<p>` with `data-part="name"`. */
function parts(html: string, name: string): string[] {
  return [...html.matchAll(new RegExp(`<p data-part="${name}"[^>]*>(.*?)</p>`, 'gs'))].map(
    ([, body]) => text(body as string),
  );
}

/** The worker's own code path for a hint request at `t`. */
function workerHint(t: TableState): Recommendation {
  const input = hintInput(t, {});
  if (input === null) throw new Error('Not the user turn');
  const response = handleAdviceRequest({ id: 1, kind: 'recommend', ...input });
  if (!response.ok) throw new Error(response.error.message);
  return response.value as Recommendation;
}

/** The rendered hint card section for the worker's recommendation at `t`. */
function renderedHint(t: TableState): string {
  const view = playerView(t.hand as HandState, t.config.userSeat);
  const card = hintCard(workerHint(t), view, t);
  return hintSection(
    renderToString(
      <TableView
        table={t}
        onAct={noop}
        onLeave={noop}
        hint={{ status: 'ready', card }}
        onHint={noop}
      />,
    ),
  );
}

function dealtIn(t: TableState): number {
  return playerView(t.hand as HandState, t.config.userSeat).players.length;
}

describe('hint card labels', () => {
  it('3, 4, 5 and 7 seats show approximate (based on 6-max)', () => {
    for (const n of [3, 4, 5, 7]) {
      const table = userTurnAt(n);
      expect(dealtIn(table)).toBe(n);
      const section = renderedHint(table);
      expect(parts(section, 'hint-approximate'), `${n} seats`).toEqual([
        'approximate (based on 6-max)',
      ]);
      expect(parts(section, 'hint-explanation')[0]).not.toContain('approximate (based on');
    }
  });

  it('8 seats show approximate (based on full ring)', () => {
    const table = userTurnAt(8);
    expect(dealtIn(table)).toBe(8);
    const section = renderedHint(table);
    expect(parts(section, 'hint-approximate')).toEqual(['approximate (based on full ring)']);
    expect(parts(section, 'hint-explanation')[0]).not.toContain('approximate (based on');
  });

  it('2, 6, 9 and 10 seats show no approximate label', () => {
    for (const n of [2, 6, 9, 10]) {
      const table = userTurnAt(n);
      expect(dealtIn(table)).toBe(n);
      const section = renderedHint(table);
      expect(section, `${n} seats`).not.toContain('data-part="hint-approximate"');
      expect(text(section)).not.toContain('approximate');
      expect(parts(section, 'hint-action')[0]).toMatch(/^Recommended: \S/);
      expect(parts(section, 'hint-explanation')[0]).not.toBe('');
    }
  });

  it('a sit-and-go at 9 big bets shows one short-stack sentence and at 10 none', () => {
    const short = sitAndGoUserAt(9);
    expect(short.stakes.bigBet).toBe(40);
    expect(short.hand?.players.find((p) => p.seat === short.config.userSeat)?.stack).toBe(360);
    const section = renderedHint(short);
    expect(parts(section, 'hint-short-stack')).toEqual([SHORT_STACK_NOTE]);
    expect(SHORT_STACK_NOTE).toBe(
      'Short stack: you have fewer than 10 big bets left, so you can make only a few more bets before you are all in.',
    );
    expect(text(section).split('Short stack:')).toHaveLength(2);
    const explanation = parts(section, 'hint-explanation');
    expect(explanation).toHaveLength(1);
    expect(explanation[0]).not.toContain('Short stack');
    const explanationHtml = /<p data-part="hint-explanation"[^>]*>(.*?)<\/p>/s.exec(section)?.[1];
    expect(explanationHtml).not.toContain('hint-short-stack');

    const deep = sitAndGoUserAt(10);
    expect(deep.hand?.players.find((p) => p.seat === deep.config.userSeat)?.stack).toBe(400);
    const deepSection = renderedHint(deep);
    expect(deepSection).not.toContain('data-part="hint-short-stack"');
    expect(text(deepSection)).not.toContain('Short stack');

    expect(renderedHint(CALL_ALL_IN)).not.toContain('data-part="hint-short-stack"');
  });
});
