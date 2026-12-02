import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/table/settings';
import { SettingsDialog } from '../../src/ui/settings/SettingsDialog';
import { SettingsScreen } from '../../src/ui/settings/SettingsScreen';

// TASK-12.9 SPEC-05: the storage warning's markup in Your data, on the screen and in the overlay.

const noop = (): void => undefined;
const W =
  '<p class="settings-storage-warning">This browser can clear your history if it runs low on storage.</p>';
const RESET = '<button type="button" class="settings-reset">Reset all data…</button>';
const occurrences = (text: string, part: string): number => text.split(part).length - 1;

const screen = (storageWarning?: boolean): string =>
  renderToString(
    storageWarning === undefined ? (
      <SettingsScreen onHome={noop} settings={DEFAULT_SETTINGS} />
    ) : (
      <SettingsScreen onHome={noop} settings={DEFAULT_SETTINGS} storageWarning={storageWarning} />
    ),
  );

const dialog = (storageWarning?: boolean): string =>
  renderToString(
    storageWarning === undefined ? (
      <SettingsDialog
        settings={DEFAULT_SETTINGS}
        saveFailed={false}
        onSettingsChange={noop}
        onClose={noop}
        version="1.2.0"
      />
    ) : (
      <SettingsDialog
        settings={DEFAULT_SETTINGS}
        saveFailed={false}
        onSettingsChange={noop}
        onClose={noop}
        version="1.2.0"
        storageWarning={storageWarning}
      />
    ),
  );

describe('Settings storage warning', () => {
  it('the storage warning renders in Your data only when storageWarning is set, on the screen and in the overlay', () => {
    const shown = screen(true);
    expect(occurrences(shown, W)).toBe(1);
    const warning = shown.indexOf(W);
    const heading = shown.indexOf('<h2 id="settings-data">Your data</h2>');
    const paragraph = shown.indexOf('there is no backup in this version.</p>');
    const sectionEnd = shown.indexOf('</section>', heading);
    const version = shown.indexOf('<p class="settings-version">');
    expect(heading).toBeGreaterThan(-1);
    expect(paragraph).toBeGreaterThan(heading);
    expect(warning).toBeGreaterThan(paragraph);
    expect(sectionEnd).toBe(warning + W.length + RESET.length);
    expect(version).toBeGreaterThan(warning);
    expect(shown).not.toContain('role="alert"');

    const overlay = dialog(true);
    expect(occurrences(overlay, W)).toBe(1);
    const overlayWarning = overlay.indexOf(W);
    const overlayHeading = overlay.indexOf('<h3 id="settings-data">Your data</h3>');
    expect(overlayHeading).toBeGreaterThan(-1);
    expect(overlayWarning).toBeGreaterThan(overlayHeading);
    expect(overlay.indexOf('</section>', overlayHeading)).toBe(
      overlayWarning + W.length + RESET.length,
    );

    for (const html of [screen(false), screen(), dialog(false), dialog()]) {
      expect(html).not.toContain('settings-storage-warning');
      expect(html).not.toContain('This browser can clear your history');
    }
  });
});
