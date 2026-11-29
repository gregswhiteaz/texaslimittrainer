import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { dealHand, nextHand, seatSession, type TableState } from '../../src/table/session';
import { TableView, type ReviewState } from '../../src/ui/table/Table';
import { FLOP_BET, SCENARIO_CODE, SHOWDOWN } from '../support/table-scenarios';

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

const OPEN = '<section class="action-log" aria-labelledby="action-log-heading">';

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

describe('action log screen acceptance', () => {
  it('the table renders the action log beside the table and hides it under an open review', () => {
    const html = render(FLOP_BET);
    const section = logSection(html) as string;
    expect(section).toContain('<h2 id="action-log-heading">Action log</h2>');
    expect(entryTexts(section)).toEqual([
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
    // The one button in the section is the log toggle (TASK-4.3).
    expect(section.match(/<button[\s>]/g)).toHaveLength(1);
    expect(section).toContain(
      '<button type="button" class="action-log-toggle" aria-expanded="true">Collapse</button>',
    );
    const layout = html.indexOf('<div class="table-layout">');
    const main = html.indexOf('<div class="table-main">');
    const at = html.indexOf(OPEN);
    expect(layout).toBeGreaterThanOrEqual(0);
    expect(main).toBeGreaterThan(layout);
    expect(at).toBeGreaterThan(main);
    // The log is the layout's last child: the layout closes right after it.
    expect(html.slice(at + section.length).startsWith('</div>')).toBe(true);

    const reviewed = render(SHOWDOWN, { entries: [], open: true });
    expect(logSection(reviewed)).toBeNull();
    expect(reviewed).toMatch(/<aside[\s>]/);
    const closed = logSection(render(SHOWDOWN, { entries: [], open: false })) as string;
    expect(entryTexts(closed)).toHaveLength(20);
    expect(
      entryTexts(logSection(render(SHOWDOWN, { entries: null, open: true })) as string),
    ).toHaveLength(20);

    const seated = logSection(render(seatSession())) as string;
    expect(seated).toContain('<h2 id="action-log-heading">Action log</h2>');
    expect(seated).toContain('<ol class="action-log-entries"></ol>');

    const next = logSection(render(dealHand(nextHand(SHOWDOWN), SCENARIO_CODE))) as string;
    expect(entryTexts(next)).toEqual(['Ben posts small blind $2', 'Cal posts big blind $4']);
  });
});
