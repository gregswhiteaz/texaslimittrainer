import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SESSION_CONFIG, seatSession } from '../../src/table/session';
import { DEFAULT_SETTINGS } from '../../src/table/settings';
import { SettingsDialog, type SettingsOverlayOptions } from '../../src/ui/settings/SettingsDialog';
import { Table, TableView } from '../../src/ui/table/Table';
import { TableScreen } from '../../src/ui/table/TableScreen';
import { FLOP_BET } from '../support/table-scenarios';

// TASK-12.3 SPEC-01, SPEC-14: the header Settings control and the Settings overlay's markup.

const noop = (): void => undefined;
const HOME = '<button type="button" class="table-home">Home</button>';
const LEAVE = '<button type="button" class="table-leave">Leave table</button>';
const ALERT =
  '<p role="alert" class="settings-error">Your change could not be saved, so the setting is unchanged.</p>';
const OVERLAY: SettingsOverlayOptions = {
  settings: DEFAULT_SETTINGS,
  saveFailed: false,
  onSettingsChange: noop,
  onOpen: noop,
};

const header = (html: string): string =>
  /<header class="table-header">(.*?)<\/header>/s.exec(html)?.[1] ?? '';
const buttons = (html: string): number => html.match(/<button[\s>]/g)?.length ?? 0;
const occurrences = (text: string, part: string): number => text.split(part).length - 1;

/** The Settings control's markup: its accessible name is its only text, the gear being aria-hidden. */
const settingsControl = (html: string): string =>
  /<button type="button" class="table-settings"[^>]*>(.*?)<\/button>/s.exec(html)?.[0] ?? '';

describe('Settings over the table', () => {
  it('the table header offers Settings between Home and Leave table only when the overlay is wired, and the overlay shows the Settings content', () => {
    for (const table of [seatSession(), FLOP_BET]) {
      const html = renderToString(
        <TableView
          table={table}
          onAct={noop}
          onLeave={noop}
          onHome={noop}
          onSpeedChange={noop}
          onSettings={noop}
        />,
      );
      const actions = header(html);
      const speed = actions.indexOf('role="radiogroup"');
      const home = actions.indexOf(HOME);
      const settings = actions.indexOf('class="table-settings"');
      const leave = actions.indexOf(LEAVE);
      expect(speed).toBeGreaterThan(-1);
      expect(home).toBeGreaterThan(speed);
      expect(settings).toBeGreaterThan(home);
      expect(leave).toBeGreaterThan(settings);
      const control = settingsControl(html);
      expect(control).toMatch(/<svg aria-hidden="true"[^>]*>.*<\/svg>/s);
      expect(control.replace(/<[^>]*>/g, '')).toBe('Settings');
      expect(control).toContain('<span class="visually-hidden">Settings</span>');
      expect(control).not.toContain('disabled');

      const leaving = renderToString(
        <TableView table={table} onAct={noop} onLeave={noop} onSettings={noop} leaving />,
      );
      expect(settingsControl(leaving)).toMatch(
        /^<button type="button" class="table-settings" disabled="">/,
      );

      const without = renderToString(
        <TableView table={table} onAct={noop} onLeave={noop} onHome={noop} onSpeedChange={noop} />,
      );
      expect(without).not.toContain('table-settings');
      expect(buttons(html)).toBe(buttons(without) + 1);
      expect(html.replace(settingsControl(html), '')).toBe(without);
    }

    expect(
      renderToString(<TableScreen config={DEFAULT_SESSION_CONFIG} onHome={noop} />),
    ).not.toContain('table-settings');
    expect(
      renderToString(
        <TableScreen config={DEFAULT_SESSION_CONFIG} onHome={noop} settingsOverlay={OVERLAY} />,
      ),
    ).toMatch(
      new RegExp(`${HOME}<button type="button" class="table-settings">.*?</button>${LEAVE}`),
    );
    const plain = renderToString(<Table />);
    expect(plain).not.toContain('table-settings');
    expect(buttons(plain)).toBe(7);
    // Closed: no overlay markup at all (D-5).
    expect(renderToString(<Table settingsOverlay={OVERLAY} />)).not.toContain('<dialog');

    const dialog = renderToString(
      <SettingsDialog
        settings={DEFAULT_SETTINGS}
        saveFailed={false}
        onSettingsChange={noop}
        onClose={noop}
        version="1.2.0"
      />,
    );
    expect(dialog).toMatch(
      /^<dialog class="settings-dialog" aria-labelledby="settings-dialog-heading"><div class="settings-dialog-header"><h2 id="settings-dialog-heading">Settings<\/h2><button type="button" class="settings-dialog-close">Close<\/button><\/div>/,
    );
    for (const [id, name] of [
      ['settings-play', 'Play'],
      ['settings-display', 'Display'],
      ['settings-data', 'Your data'],
    ]) {
      expect(dialog).toContain(
        `<section class="settings-section" aria-labelledby="${id}"><h3 id="${id}">${name}</h3>`,
      );
    }
    expect(occurrences(dialog, '<h2')).toBe(1);
    expect(dialog).toContain('<legend>Default speed</legend>');
    expect(dialog).toMatch(
      /<input type="radio" name="default-speed" checked="" value="rapid"\/>Rapid/,
    );
    expect(dialog).toMatch(
      /<input type="radio" name="default-speed" value="realistic"\/>Realistic/,
    );
    expect(dialog).toMatch(/<input type="checkbox" checked=""\/>Show opponent styles at the table/);
    expect(dialog).toContain('<p class="settings-version">Version 1.2.0</p>');
    expect(dialog).not.toContain('← Home');
    expect(dialog).not.toContain('<h1');
    expect(dialog).not.toContain('disabled');
  });

  it('the overlay shows the save-failed alert and disables controls while settings load', () => {
    const failed = renderToString(
      <SettingsDialog
        settings={DEFAULT_SETTINGS}
        saveFailed={true}
        onSettingsChange={noop}
        onClose={noop}
      />,
    );
    expect(occurrences(failed, ALERT)).toBe(1);
    expect(occurrences(failed, 'role="alert"')).toBe(1);
    const headerEnd = failed.indexOf('</div>') + '</div>'.length;
    expect(failed.indexOf(ALERT)).toBe(headerEnd);
    expect(failed.indexOf('aria-labelledby="settings-play"')).toBeGreaterThan(headerEnd);

    const saved = renderToString(
      <SettingsDialog
        settings={DEFAULT_SETTINGS}
        saveFailed={false}
        onSettingsChange={noop}
        onClose={noop}
      />,
    );
    expect(saved).not.toContain('role="alert"');
    expect(saved).not.toContain('settings-error');

    const loading = renderToString(
      <SettingsDialog
        settings={undefined}
        saveFailed={false}
        onSettingsChange={noop}
        onClose={noop}
      />,
    );
    const inputs = loading.match(/<input [^>]*>/g) ?? [];
    expect(inputs).toHaveLength(11);
    for (const input of inputs) expect(input).toContain('disabled=""');
    expect(loading).toContain('<button type="button" class="settings-dialog-close">Close</button>');
  });
});
