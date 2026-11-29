import { useLayoutEffect, useRef } from 'react';
import type { ActionLogEntry } from '../../table/action-log';

/** A list that overflows is a tab stop (axe scrollable-region-focusable); one that fits isn't (A-6). Set on the
 *  DOM node, not through React state. */
function markScrolling(list: HTMLOListElement): void {
  if (list.scrollHeight > list.clientHeight) list.setAttribute('tabindex', '0');
  else list.removeAttribute('tabindex');
}

/** The current hand's actions and streets in order (TASK-4.1). Not a live region (A-5). Collapsed, the list
 *  is not rendered; the toggle asks for the other state (TASK-4.3). */
export function ActionLog({
  entries,
  collapsed = false,
  onCollapsedChange,
}: {
  readonly entries: readonly ActionLogEntry[];
  readonly collapsed?: boolean;
  readonly onCollapsedChange?: (collapsed: boolean) => void;
}): React.JSX.Element {
  const list = useRef<HTMLOListElement>(null);
  const texts = entries.map((entry) => entry.text).join('\n');
  useLayoutEffect(() => {
    const node = list.current;
    if (node === null) return;
    node.scrollTop = node.scrollHeight;
    markScrolling(node);
  }, [texts, collapsed]);
  useLayoutEffect(() => {
    const onResize = (): void => {
      if (list.current !== null) markScrolling(list.current);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return (
    <section className="action-log" aria-labelledby="action-log-heading">
      <div className="action-log-head">
        <h2 id="action-log-heading">Action log</h2>
        <button
          type="button"
          className="action-log-toggle"
          aria-expanded={!collapsed}
          onClick={() => onCollapsedChange?.(!collapsed)}
        >
          {collapsed ? 'Expand' : 'Collapse'}
        </button>
      </div>
      {!collapsed && (
        <ol ref={list} className="action-log-entries">
          {entries.map((entry, index) => (
            <li key={index} data-log-entry={entry.kind}>
              {entry.text}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
