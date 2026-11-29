import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { withSpeed, type TableState } from '../../src/table/session';
import { Table, TableView } from '../../src/ui/table/Table';
import { FLOP_BET } from '../support/table-scenarios';

const noop = (): void => undefined;

const header = (html: string): string =>
  /<header class="table-header">(.*?)<\/header>/s.exec(html)?.[1] ?? '';

interface Radio {
  value: string;
  label: string;
  checked: boolean;
  disabled: boolean;
}

/** The header's Speed radiogroups, each with its visible label and radios. */
function speedGroups(html: string): { label: string; radios: Radio[] }[] {
  return [...header(html).matchAll(/<div role="radiogroup"([^>]*)>(.*?)<\/div>/gs)].map(
    ([, attrs = '', body = '']) => {
      const id = /aria-labelledby="([^"]*)"/.exec(attrs)?.[1] ?? '';
      return {
        label: new RegExp(`<span id="${id}">([^<]*)</span>`).exec(body)?.[1] ?? '',
        radios: [...body.matchAll(/<label><input([^>]*)\/>([^<]*)<\/label>/g)].map(
          ([, input = '', label = '']) => {
            expect(input).toMatch(/\stype="radio"/);
            return {
              value: /\svalue="([^"]*)"/.exec(input)?.[1] ?? '',
              label,
              checked: /\schecked=""/.test(input),
              disabled: /\sdisabled=""/.test(input),
            };
          },
        ),
      };
    },
  );
}

function view(table: TableState, leaving = false): string {
  return renderToString(
    <TableView table={table} onAct={noop} onLeave={noop} onSpeedChange={noop} leaving={leaving} />,
  );
}

const radios = (checked: string, disabled = false): Radio[] => [
  { value: 'rapid', label: 'Rapid', checked: checked === 'rapid', disabled },
  { value: 'realistic', label: 'Realistic', checked: checked === 'realistic', disabled },
];

describe('Table Speed control (REQ-011.3)', () => {
  it('the table header shows the speed control at the current speed', () => {
    expect(FLOP_BET.config.speed).toBe('rapid');
    const rapid = view(FLOP_BET);
    expect(speedGroups(rapid)).toEqual([{ label: 'Speed', radios: radios('rapid') }]);
    expect(rapid.match(/role="radiogroup"/g)).toHaveLength(1);
    expect(rapid.match(/<input[\s>]/g)).toHaveLength(2);

    expect(speedGroups(view(withSpeed(FLOP_BET, 'realistic')))).toEqual([
      { label: 'Speed', radios: radios('realistic') },
    ]);
    expect(speedGroups(view(FLOP_BET, true))).toEqual([
      { label: 'Speed', radios: radios('rapid', true) },
    ]);

    const without = renderToString(<TableView table={FLOP_BET} onAct={noop} onLeave={noop} />);
    expect(without).not.toContain('radiogroup');
    expect(without).not.toContain('<input');

    expect(speedGroups(renderToString(<Table />))).toEqual([
      { label: 'Speed', radios: radios('rapid') },
    ]);
    expect(speedGroups(renderToString(<Table config={{ speed: 'realistic' }} />))).toEqual([
      { label: 'Speed', radios: radios('realistic') },
    ]);
  });
});
