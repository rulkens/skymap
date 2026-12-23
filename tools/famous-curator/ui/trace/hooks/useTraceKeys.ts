import { useEffect, useRef } from 'react';
import type { TraceSession } from '../../../@types/trace/TraceSession';
import { runTraceKey } from '../utils/runTraceKey';

export function useTraceKeys(session: TraceSession): void {
  const latest = useRef(session);
  latest.current = session;
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.target instanceof HTMLInputElement && e.target.type !== 'checkbox') {
        if (e.target.type !== 'range') return;
      }
      const s = latest.current;
      if (e.key === 'Tab') {
        // Shift+Tab, and Tab in a field or a dialog, stay the browser's.
        const inField = (e.target as Element).closest?.('select, textarea, dialog, [popover]');
        if (!s.canHide || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || inField) return;
        e.preventDefault();
        if (!e.repeat) runTraceKey('Tab', s);
        return;
      }
      if (e.metaKey || e.ctrlKey) {
        if (e.key.toLowerCase() !== 'z') return;
        if (e.shiftKey) s.redo();
        else s.undo();
        e.preventDefault();
        return;
      }
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (runTraceKey(key, s)) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
