import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { TableState } from '../../src/table/session';
import { TableView } from '../../src/ui/table/Table';
import { KINGS_SHOWDOWN, SIDE_POT_SHOWDOWN } from '../support/table-scenarios';

const noop = (): void => undefined;

/** The markup of `<div class="table-felt">`, up to the Seats list that follows it. */
function felt(table: TableState): string {
  const html = renderToString(<TableView table={table} onAct={noop} onLeave={noop} />);
  const match = /<div class="table-felt">(.*)<ul aria-label="Seats"/s.exec(html);
  if (match === null) throw new Error(`No felt in ${html}`);
  return match[0];
}

it('the hand result renders inside the felt after the pot', () => {
  const kings = felt(KINGS_SHOWDOWN);
  expect(kings).toMatch(
    /<div role="group" aria-label="Board"[^>]*>.*?<\/div><p class="table-pot">Pot \$0<\/p><div role="status" class="hand-result">.*<\/div><\/div><ul aria-label="Seats"$/s,
  );
  expect(kings.match(/role="status"/g)).toHaveLength(1);

  const sidePot = felt(SIDE_POT_SHOWDOWN);
  expect(sidePot).toContain('Pot $0');
  const pot = sidePot.search(/<p class="table-pot">|<ul aria-label="Pots"/);
  const status = sidePot.indexOf('<div role="status" class="hand-result">');
  expect(pot).toBeGreaterThan(0);
  expect(status).toBeGreaterThan(pot);
  expect(sidePot).toMatch(/<\/ul><\/div><\/div><ul aria-label="Seats"$/);
  expect(sidePot).toContain('<ul aria-label="Shown hands">');
});
