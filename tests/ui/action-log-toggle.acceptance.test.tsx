import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { TableState } from '../../src/table/session';
import { Table, TableView, type ReviewState } from '../../src/ui/table/Table';
import { FLOP_BET, SHOWDOWN } from '../support/table-scenarios';

// TASK-4.3 (REQ-023.4): the action log's Collapse / Expand toggle.

const noop = (): void => undefined;

const render = (
  table: TableState,
  logCollapsed: boolean,
  review: ReviewState | null = null,
): string =>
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
      logCollapsed={logCollapsed}
      onLogCollapsedChange={noop}
    />,
  );

const OPEN = '<section class="action-log" aria-labelledby="action-log-heading">';
const H2 = '<h2 id="action-log-heading">Action log</h2>';
const COLLAPSE =
  '<button type="button" class="action-log-toggle" aria-expanded="true">Collapse</button>';
const EXPAND =
  '<button type="button" class="action-log-toggle" aria-expanded="false">Expand</button>';

/** The action log section's markup, or null when it isn't rendered. */
function logSection(html: string): string | null {
  const start = html.indexOf(OPEN);
  if (start < 0) return null;
  expect(html.indexOf(OPEN, start + 1)).toBe(-1);
  return html.slice(start, html.indexOf('</section>', start) + '</section>'.length);
}

const entryTexts = (section: string): string[] =>
  [...section.matchAll(/<li data-log-entry="(action|street)">([^<]*)<\/li>/g)].map(
    (m) => m[2] ?? '',
  );

describe('action log toggle acceptance (TASK-4.3)', () => {
  it('collapsed and expanded log markup', () => {
    const expanded = logSection(render(FLOP_BET, false)) as string;
    expect(expanded.match(/<button[\s>]/g)).toHaveLength(1);
    expect(expanded).toContain(`${OPEN}<div class="action-log-head">${H2}${COLLAPSE}</div>`);
    expect(expanded).toContain('<ol class="action-log-entries">');
    expect(entryTexts(expanded)).toEqual([
      'Ava posts small blind $2',
      'Ben posts big blind $4',
      'Cal folds',
      'Dee folds',
      'You raise to $8',
      'Eli calls $8',
      'Ava folds',
      'Ben calls $4',
      'Flop: K♠ 9♦ 4♣ (pot $26)',
      'Ben bets $4',
    ]);

    const collapsed = logSection(render(FLOP_BET, true)) as string;
    expect(collapsed).toBe(`${OPEN}<div class="action-log-head">${H2}${EXPAND}</div></section>`);
    expect(collapsed).not.toMatch(/<(ol|li)[\s>]/);
  });

  it('the toggle is the one new table button and an open review hides it', () => {
    const plain = renderToString(<Table />);
    // Leave table, the 5 bot seats' stats buttons and the action log toggle.
    expect(plain.match(/<button[\s>]/g)).toHaveLength(7);
    expect(plain.match(/class="action-log-toggle"/g)).toHaveLength(1);
    expect(renderToString(<Table logCollapsed />)).toContain(EXPAND);

    for (const logCollapsed of [false, true]) {
      const reviewed = render(SHOWDOWN, logCollapsed, { entries: [], open: true });
      expect(logSection(reviewed)).toBeNull();
      expect(reviewed).not.toContain('action-log-toggle');
      expect(reviewed).toMatch(/<aside[\s>]/);
    }
  });
});
