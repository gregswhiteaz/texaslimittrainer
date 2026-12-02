import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/table/settings';
import { ResetDataDialog } from '../../src/ui/settings/ResetDataDialog';
import { SettingsDialog } from '../../src/ui/settings/SettingsDialog';
import { SettingsScreen } from '../../src/ui/settings/SettingsScreen';

// TASK-12.4 SPEC-08: the Reset all data button in Your data and the confirmation dialog's markup.

const noop = (): void => undefined;
const resolved = (): Promise<void> => Promise.resolve();
const BUTTON = '<button type="button" class="settings-reset">Reset all data…</button>';
const PARAGRAPH = 'there is no backup in this version.</p>';
const WARNING =
  '<p class="settings-storage-warning">This browser can clear your history if it runs low on storage.</p>';
const OPEN =
  '<dialog class="reset-data-dialog" aria-labelledby="reset-data-heading" aria-describedby="reset-data-text">' +
  '<h2 id="reset-data-heading">Delete all your data?</h2>' +
  '<p id="reset-data-text">Every session, hand, report, statistic and setting stored in this browser will be ' +
  'permanently deleted. There is no backup, so this cannot be undone.</p>';
const ALERT =
  '<p role="alert" class="reset-data-error">Your data could not be deleted, so nothing was changed.</p>';
const actions = (disabled: string): string =>
  '<div class="reset-data-actions">' +
  `<button type="button" class="reset-data-cancel"${disabled}>Cancel</button>` +
  `<button type="button" class="reset-data-confirm"${disabled}>Delete everything</button>` +
  '</div></dialog>';
const occurrences = (text: string, part: string): number => text.split(part).length - 1;

const screen = (storageWarning: boolean): string =>
  renderToString(
    <SettingsScreen
      onHome={noop}
      settings={DEFAULT_SETTINGS}
      storageWarning={storageWarning}
      onResetAll={resolved}
    />,
  );
const overlay = (storageWarning: boolean): string =>
  renderToString(
    <SettingsDialog
      settings={DEFAULT_SETTINGS}
      saveFailed={false}
      onSettingsChange={noop}
      onClose={noop}
      storageWarning={storageWarning}
      onResetAll={resolved}
    />,
  );
const dialog = (deleting: boolean, failed: boolean): string =>
  renderToString(
    <ResetDataDialog deleting={deleting} failed={failed} onConfirm={noop} onCancel={noop} />,
  );

describe('Reset all data (TASK-12.4)', () => {
  it('the reset button and dialog markup', () => {
    for (const html of [screen(false), overlay(false)]) {
      expect(occurrences(html, BUTTON)).toBe(1);
      const button = html.indexOf(BUTTON);
      expect(html.indexOf(PARAGRAPH) + PARAGRAPH.length).toBe(button);
      expect(html.indexOf('</section>', button)).toBe(button + BUTTON.length);
      expect(html).not.toContain('<dialog class="reset-data-dialog"');
    }
    for (const html of [screen(true), overlay(true)]) {
      expect(occurrences(html, BUTTON)).toBe(1);
      const button = html.indexOf(BUTTON);
      expect(html.indexOf(PARAGRAPH) + PARAGRAPH.length).toBe(html.indexOf(WARNING));
      expect(html.indexOf(WARNING) + WARNING.length).toBe(button);
      expect(html.indexOf('</section>', button)).toBe(button + BUTTON.length);
    }

    expect(dialog(false, false)).toBe(OPEN + actions(''));
    expect(dialog(true, false)).toBe(OPEN + actions(' disabled=""'));
    expect(dialog(false, true)).toBe(OPEN + ALERT + actions(''));
    for (const html of [dialog(false, false), dialog(true, false), dialog(false, true)]) {
      expect(occurrences(html, '<button')).toBe(2);
      expect(html.indexOf('>Cancel</button>')).toBeLessThan(
        html.indexOf('>Delete everything</button>'),
      );
    }
  });
});
