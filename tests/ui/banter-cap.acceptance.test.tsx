// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { replayCodeFromWords } from '../../src/engine/deck';
import type { BanterWords } from '../../src/table/banter';
import type { TableState } from '../../src/table/session';
import { TableView } from '../../src/ui/table/Table';
import { useBanter } from '../../src/ui/table/useBanter';
import { userTableAfter } from '../support/table-scenarios';

// TASK-4.8: the table keeps the 10-hand banter cap across hands, and after a resume.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = (): void => undefined;
const ALWAYS_SPEAK = (): BanterWords => () => () => 0;

/** Cal (seat 3) wins $80 uncontested at $4/$8 (10 big bets): a `won` trigger. */
const CAL_80 = userTableAfter(
  {},
  '3:raise 4:call 5:call 6:call 1:call 2:call 1:check 2:check 3:bet 4:call 5:call 6:call 1:fold 2:fold 3:bet 4:call 5:fold 6:fold 3:bet 4:fold',
);
/** CAL_80 as hand `n`, with its own replay code. */
const calAt = (n: number): TableState => ({
  ...CAL_80,
  handNumber: n,
  replayCode: replayCodeFromWords([0x4a5e, 4, 8, n]),
});

function Probe({
  table,
  resumed,
}: {
  readonly table: TableState;
  readonly resumed: boolean;
}): React.JSX.Element {
  const bubbles = useBanter(table, ALWAYS_SPEAK, resumed);
  return <TableView table={table} bubbles={bubbles} onAct={noop} onLeave={noop} />;
}

const mounted: { root: Root; container: HTMLElement }[] = [];

function mount(resumed: boolean): { show: (t: TableState) => void; container: HTMLElement } {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  const show = (t: TableState): void =>
    act(() =>
      root.render(
        <StrictMode>
          <Probe table={t} resumed={resumed} />
        </StrictMode>,
      ),
    );
  return { show, container };
}

const calBubble = (container: HTMLElement) =>
  container.querySelector('p.banter-bubble[data-banter-seat="3"]');
const anyBubble = (container: HTMLElement) => container.querySelector('.banter-bubble');

beforeEach(() => {
  vi.useFakeTimers();
  // Reduced motion: happy-dom's Web Animations reject when the table's chip motion is cancelled.
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: true,
    addEventListener: noop,
    removeEventListener: noop,
  } as unknown as MediaQueryList);
});

afterEach(() => {
  for (const { root, container } of mounted.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('banter cap in the table', () => {
  it('the table keeps a bot quiet for 10 hands after it speaks', () => {
    const fresh = mount(false);
    fresh.show(calAt(40));
    expect(calBubble(fresh.container)).not.toBeNull();
    act(() => vi.advanceTimersByTime(3000));
    expect(anyBubble(fresh.container)).toBeNull();
    fresh.show(calAt(45));
    expect(anyBubble(fresh.container)).toBeNull();
    fresh.show(calAt(50));
    expect(calBubble(fresh.container)).not.toBeNull();

    const resumed = mount(true);
    resumed.show(calAt(40));
    expect(anyBubble(resumed.container)).toBeNull();
    resumed.show(calAt(49));
    expect(anyBubble(resumed.container)).toBeNull();
    resumed.show(calAt(50));
    expect(calBubble(resumed.container)).not.toBeNull();
  });
});
