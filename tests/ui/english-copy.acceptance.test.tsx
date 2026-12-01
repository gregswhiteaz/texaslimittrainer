import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SESSION_CONFIG, seatSession, type TableState } from '../../src/table/session';
import { TableView, type ReviewState } from '../../src/ui/table/Table';
import { TableScreen } from '../../src/ui/table/TableScreen';
import {
  FLOP_BET,
  PREFLOP_DECISION,
  RIVER,
  SHOWDOWN,
  TURN_DECISION,
  withFinalStacks,
} from '../support/table-scenarios';
import {
  SCENE_COPY,
  TABLE_COPY,
  copyPattern,
  type CopyContext,
  type CopyId,
  type Scene,
} from './table-copy';

const noop = (): void => undefined;

const render = (table: TableState, review: ReviewState | null = null): string =>
  renderToString(
    <TableView
      table={table}
      onAct={noop}
      onLeave={noop}
      onHome={noop}
      onSpeedChange={noop}
      onHint={noop}
      onRebuy={noop}
      onDealNext={noop}
      review={review}
    />,
  );

const ENTITIES: Record<string, string> = {
  '&#x27;': "'",
  '&amp;': '&',
  '&quot;': '"',
  '&lt;': '<',
  '&gt;': '>',
};
const unescape = (text: string): string =>
  text.replace(/&#x27;|&amp;|&quot;|&lt;|&gt;/g, (entity) => ENTITIES[entity] ?? entity);

/** Every aria-label value and every non-empty text run of `html`, unescaped and trimmed. */
function extractStrings(html: string): string[] {
  const markup = html.replace(/<!-- -->/g, '').replace(/<(style|script)\b[^>]*>.*?<\/\1>/gs, '');
  const labels = [...markup.matchAll(/aria-label="([^"]*)"/g)].map((m) => unescape(m[1] ?? ''));
  const texts = [...markup.matchAll(/>([^<]+)</g)]
    .map((m) => unescape(m[1] ?? '').trim())
    .filter((text) => text !== '');
  return [...labels, ...texts];
}

const contextOf = (table: TableState): CopyContext => ({
  names: table.seats.map((s) => s.name),
  gameType: table.config.gameType,
});

const matchesId = (text: string, id: CopyId, ctx: CopyContext): boolean =>
  TABLE_COPY[id].some((template) => copyPattern(template, ctx).test(text));

/** The strings that match no copy entry, and the required ids that no string matches. */
function checkCopy(
  strings: readonly string[],
  ctx: CopyContext,
  required: readonly CopyId[],
): { unmatched: string[]; missing: CopyId[] } {
  const ids = Object.keys(TABLE_COPY) as CopyId[];
  return {
    unmatched: strings.filter((text) => !ids.some((id) => matchesId(text, id, ctx))),
    missing: required.filter((id) => !strings.some((text) => matchesId(text, id, ctx))),
  };
}

const SEATED = seatSession();
const BUST = withFinalStacks([160, 222, 160, 160, 0, 165]);

const SCENES: Record<Scene, { table: TableState; html: () => string }> = {
  seated: {
    table: SEATED,
    html: () => render(SEATED) + renderToString(<TableScreen config={DEFAULT_SESSION_CONFIG} />),
  },
  preflop: { table: PREFLOP_DECISION, html: () => render(PREFLOP_DECISION) },
  flop: { table: FLOP_BET, html: () => render(FLOP_BET) },
  turn: { table: TURN_DECISION, html: () => render(TURN_DECISION) },
  river: { table: RIVER, html: () => render(RIVER) },
  showdown: { table: SHOWDOWN, html: () => render(SHOWDOWN, { entries: [], open: false }) },
  bust: { table: BUST, html: () => render(BUST, null) },
};

describe('English copy list acceptance', () => {
  it('every Table screen label and accessible name is in the English copy list', () => {
    for (const [scene, { table, html }] of Object.entries(SCENES) as [
      Scene,
      (typeof SCENES)[Scene],
    ][]) {
      const strings = extractStrings(html());
      const { unmatched, missing } = checkCopy(strings, contextOf(table), SCENE_COPY[scene]);
      expect({ scene, unmatched, missing }).toEqual({ scene, unmatched: [], missing: [] });
    }
    const bust = extractStrings(SCENES.bust.html());
    expect(bust).toContain('Out of chips');
    expect(bust).toContain('Your stack is $0. Rebuy for $160 to keep playing, or leave the table.');
  });

  it('the copy check rejects other languages, ungrouped amounts and missing labels', () => {
    const ctx = contextOf(FLOP_BET);
    const strings = extractStrings(SCENES.flop.html());
    const check = (changed: readonly string[]): ReturnType<typeof checkCopy> =>
      checkCopy(changed, ctx, SCENE_COPY.flop);
    expect(check(strings)).toEqual({ unmatched: [], missing: [] });

    const pot = strings.find((text) => /^Pot \$\d+$/.test(text)) as string;
    expect(pot).toBe('Pot $30');
    const replaced = (from: string, to: string): string[] =>
      strings.map((text) => (text === from ? to : text));
    expect(check(replaced(pot, 'Bote $30')).unmatched).toEqual(['Bote $30']);
    expect(check(replaced('Leave table', 'Quitter la table')).unmatched).toEqual([
      'Quitter la table',
    ]);

    const stack = /<span data-part="stack">([^<]*)<\/span>/.exec(SCENES.flop.html())?.[1] as string;
    const ungrouped = strings.map((text, i) => (i === strings.indexOf(stack) ? '$1240' : text));
    expect(check(ungrouped).unmatched).toEqual(['$1240']);

    expect(check(strings.filter((text) => text !== 'Your actions')).missing).toEqual([
      'your-actions',
    ]);
  });
});
