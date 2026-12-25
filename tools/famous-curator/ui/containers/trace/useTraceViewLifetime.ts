import { useEffect } from 'react';
import { leaveRequested, viewClosed, viewOpened } from '../../state/list/listSlice';
import { flushRequested } from '../../state/save/saveSlice';
import { useTraceDispatch, useTraceStore } from '../../store/hooks';

/** Opens the view in the store, and writes or holds unsaved work on the way out. */
export function useTraceViewLifetime(): void {
  const dispatch = useTraceDispatch();
  const store = useTraceStore();
  useEffect(() => {
    dispatch(viewOpened());
    const leave = (): void => void dispatch(flushRequested());
    window.addEventListener('pagehide', leave);
    // Back or a typed address would drop this view, and unwritten work with it. `popstate` comes
    // before every `hashchange` listener, so the address is put back before `Root` reads it.
    const hold = (): void => {
      if (location.hash.startsWith('#trace')) return;
      const { save, list } = store.getState();
      if (!save.failed && !save.waiting && !save.outstanding) return;
      const wanted = location.hash;
      history.replaceState(null, '', `#trace/${list.activeId}`);
      if (!save.failed) dispatch(leaveRequested(wanted));
    };
    window.addEventListener('popstate', hold);
    return () => {
      window.removeEventListener('popstate', hold);
      window.removeEventListener('pagehide', leave);
      dispatch(viewClosed());
    };
  }, [dispatch, store]);
}
