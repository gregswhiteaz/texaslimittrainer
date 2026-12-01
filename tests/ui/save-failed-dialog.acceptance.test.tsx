import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { userBusted, type TableState } from '../../src/table/session';
import { SAVE_FAILED_HEADING, SAVE_FAILED_MESSAGE } from '../../src/ui/table/SaveFailedDialog';
import { TableView } from '../../src/ui/table/Table';
import { KINGS_SHOWDOWN, withFinalStacks } from '../support/table-scenarios';

// TASK-13.3 (SPEC-08): the save-failed dialog shows only while a save failed, and before the bust dialog.

const noop = (): void => undefined;
const BUST = [160, 222, 160, 160, 0, 165];

const render = (
  table: TableState,
  saveFailed: { retrying: boolean; onRetry: () => void } | null,
  leaving = false,
): string =>
  renderToString(
    <TableView
      table={table}
      onAct={noop}
      onLeave={noop}
      onHome={noop}
      review={null}
      onRebuy={noop}
      saveFailed={saveFailed}
      leaving={leaving}
    />,
  );

const countOf = (html: string, part: string): number => html.split(part).length - 1;

describe('save-failed dialog acceptance', () => {
  it('the save-failed dialog shows only while a save failed and before the bust dialog', () => {
    const failed = render(KINGS_SHOWDOWN, { retrying: false, onRetry: noop });
    expect(countOf(failed, '<dialog')).toBe(1);
    expect(failed).toContain(
      '<dialog class="save-failed-dialog" aria-labelledby="save-failed-heading">',
    );
    expect(failed).toContain(`<h2 id="save-failed-heading">${SAVE_FAILED_HEADING}</h2>`);
    expect(failed).toContain(`<p>${SAVE_FAILED_MESSAGE}</p>`);
    const retry = '<button type="button" class="save-failed-retry">Retry</button>';
    const leave = '<button type="button" class="save-failed-leave">Leave table</button>';
    expect(failed).toContain(retry + leave);

    const retrying = render(KINGS_SHOWDOWN, { retrying: true, onRetry: noop });
    expect(retrying).toContain(
      '<button type="button" class="save-failed-retry" disabled="">Retry</button>',
    );

    const busted = withFinalStacks(BUST);
    expect(userBusted(busted)).toBe(true);
    expect(render(busted, null)).toContain('class="bust-dialog"');
    const bustedFailed = render(busted, { retrying: false, onRetry: noop });
    expect(countOf(bustedFailed, '<dialog')).toBe(1);
    expect(bustedFailed).toContain('class="save-failed-dialog"');
    expect(bustedFailed).not.toContain('bust-dialog');

    expect(render(KINGS_SHOWDOWN, null)).not.toContain('save-failed-dialog');
    expect(render(KINGS_SHOWDOWN, { retrying: false, onRetry: noop }, true)).not.toContain(
      'save-failed-dialog',
    );
  });
});
