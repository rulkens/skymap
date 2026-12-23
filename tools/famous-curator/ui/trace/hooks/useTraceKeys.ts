import { useEffect } from 'react';
import type { TraceSession } from '../../../@types/trace/TraceSession';
import { redone, undone } from '../../state/document/documentSlice';
import { selectDrawing } from '../../state/view/selectDrawing';
import { runTraceKey } from '../utils/runTraceKey';

export function useTraceKeys(session: TraceSession): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.target instanceof HTMLInputElement && e.target.type !== 'checkbox') {
        if (e.target.type !== 'range') return;
      }
      if (e.key === 'Tab') {
        // Shift+Tab, and Tab in a field or a dialog, stay the browser's.
        const inField = (e.target as Element).closest?.('select, textarea, dialog, [popover]');
        // With no drawing to hide, Tab moves focus as usual.
        const state = session.getState();
        const canHide = state.subject.subject !== null && !selectDrawing(state);
        if (!canHide || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || inField) return;
        e.preventDefault();
        if (!e.repeat) runTraceKey('Tab', session);
        return;
      }
      if (e.metaKey || e.ctrlKey) {
        if (e.key.toLowerCase() !== 'z') return;
        session.dispatch(e.shiftKey ? redone() : undone());
        e.preventDefault();
        return;
      }
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (runTraceKey(key, session)) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session]);
}
