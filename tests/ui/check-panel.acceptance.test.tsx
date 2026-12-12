// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHECK_PANEL_MS } from '../../src/table/check-panel';
import { TableView } from '../../src/ui/table/Table';
import { useCheckPanel } from '../../src/ui/table/useCheckPanel';
import { FLOP_BET } from '../support/table-scenarios';

// TASK-15.1: the check panel's 1.0 s timer and its markup.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = (): void => undefined;

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('check panel', () => {
  it('the check panel shows at once and hides 1000 ms after the last show', () => {
    vi.useFakeTimers();
    expect(CHECK_PANEL_MS).toBe(1000);
    const seen: { visible: boolean; show: () => void }[] = [];
    function Probe(): null {
      seen.push(useCheckPanel());
      return null;
    }
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    act(() =>
      root.render(
        <StrictMode>
          <Probe />
        </StrictMode>,
      ),
    );
    const latest = (): { visible: boolean; show: () => void } =>
      seen.at(-1) as { visible: boolean; show: () => void };
    const show = latest().show;
    expect(latest().visible).toBe(false);
    expect(vi.getTimerCount()).toBe(0);

    act(() => show());
    expect(latest().visible).toBe(true);
    expect(latest().show).toBe(show);
    act(() => vi.advanceTimersByTime(999));
    expect(latest().visible).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(latest().visible).toBe(false);
    expect(vi.getTimerCount()).toBe(0);

    // A second show() restarts the 1000 ms.
    act(() => show());
    act(() => vi.advanceTimersByTime(500));
    act(() => show());
    act(() => vi.advanceTimersByTime(999));
    expect(latest().visible).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(latest().visible).toBe(false);
    expect(vi.getTimerCount()).toBe(0);

    // Unmounting while visible leaves no timer.
    act(() => show());
    expect(latest().visible).toBe(true);
    expect(vi.getTimerCount()).toBe(1);
    act(() => root.unmount());
    expect(vi.getTimerCount()).toBe(0);
  });

  it('the check panel markup is aria-hidden, unfocusable and absent unless shown', () => {
    const shown = renderToString(
      <TableView table={FLOP_BET} onAct={noop} onLeave={noop} checkPanel />,
    );
    const hidden = renderToString(<TableView table={FLOP_BET} onAct={noop} onLeave={noop} />);
    const off = renderToString(
      <TableView table={FLOP_BET} onAct={noop} onLeave={noop} checkPanel={false} />,
    );
    expect(off).toBe(hidden);
    expect(hidden).not.toContain('check-panel');

    const host = document.createElement('div');
    host.innerHTML = shown;
    const felt = host.querySelector('.table-felt') as HTMLElement;
    const panel = felt.lastElementChild as HTMLElement;
    expect(panel.outerHTML.startsWith('<div class="check-panel" aria-hidden="true">')).toBe(true);
    expect(host.querySelectorAll('.check-panel')).toHaveLength(1);
    const svgs = panel.querySelectorAll('svg');
    expect(svgs).toHaveLength(1);
    expect(svgs[0]?.getAttribute('focusable')).toBe('false');
    expect(panel.innerHTML).not.toMatch(/tabindex|<button|<a[\s>]|<input/i);
    expect(panel.hasAttribute('tabindex')).toBe(false);

    // Removing the panel gives exactly the markup without it.
    panel.remove();
    const plain = document.createElement('div');
    plain.innerHTML = hidden;
    expect(host.innerHTML).toBe(plain.innerHTML);
  });
});
