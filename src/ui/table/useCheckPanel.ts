import { useCallback, useEffect, useRef, useState } from 'react';
import { CHECK_PANEL_MS } from '../../table/check-panel';

/** The check panel's visibility: show() makes it visible at once and (re)starts a CHECK_PANEL_MS timer that hides
 *  it; no timer runs while hidden or after unmount. */
export function useCheckPanel(): { readonly visible: boolean; readonly show: () => void } {
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    setVisible(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setVisible(false);
    }, CHECK_PANEL_MS);
  }, []);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  return { visible, show };
}
