import { useCallback, useEffect, useMemo, useState, type ReactNode, memo } from 'react';
import type { TraceResources } from '../../../@types/trace/TraceResources';
import CuratorShell from '../../components/CuratorShell/CuratorShell';
import { useDiscProposal } from '../../discFinder/hooks/useDiscProposal';
import { proposedShapes } from '../../discFinder/utils/proposedShapes';
import { selectDisc } from '../../state/document/selectDisc';
import { selectSettledDoc } from '../../state/document/selectSettledDoc';
import { leaveRequested, viewClosed, viewOpened } from '../../state/list/listSlice';
import { flushRequested } from '../../state/save/saveSlice';
import { selectDrawing } from '../../state/view/selectDrawing';
import { useTraceDispatch, useTraceSelector, useTraceStore } from '../../store/hooks';
import { useTraceKeys } from '../../trace/hooks/useTraceKeys';
import { createTraceDrag } from '../../trace/utils/createTraceDrag';
import { runTraceKey } from '../../trace/utils/runTraceKey';
import TraceArmListContainer from './TraceArmListContainer';
import TraceDiscEditorContainer from './TraceDiscEditorContainer';
import TraceDiscSectionContainer from './TraceDiscSectionContainer';
import TraceGalaxyListContainer from './TraceGalaxyListContainer';
import TracePanelsContainer from './TracePanelsContainer';
import TraceSelectedContainer from './TraceSelectedContainer';
import TraceStatusBarContainer from './TraceStatusBarContainer';
import TraceToolStripContainer from './TraceToolStripContainer';
import TraceViewSectionContainer from './TraceViewSectionContainer';
import styles from './TraceAppContainer.module.css';
import { NO_SHAPES } from './data/noShapes.constant';

export type TraceAppContainerProps = {
  readonly resources: TraceResources;
};

/**
 * The trace view: two synchronised panels over one galaxy's structure, corrected with the tools or
 * their keys. Nothing selected here changes during a drag.
 */
function TraceAppContainer({ resources }: TraceAppContainerProps): ReactNode {
  const dispatch = useTraceDispatch();
  const store = useTraceStore();
  const subject = useTraceSelector((s) => s.subject.subject);
  const error = useTraceSelector((s) => s.subject.error);
  const disc = useTraceSelector(selectDisc);
  const drawing = useTraceSelector(selectDrawing);
  const alignment = useTraceSelector((s) => selectSettledDoc(s).alignment);
  const images = subject ? resources.images : null;
  const unsaved = useTraceSelector((s) => s.save.failed !== null);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent): void => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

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

  const [drag] = useState(() => createTraceDrag(dispatch));
  useEffect(() => {
    window.addEventListener('pointerup', drag.release);
    return () => window.removeEventListener('pointerup', drag.release);
  }, [drag]);

  const session = useMemo(
    () => ({
      getState: store.getState,
      dispatch,
      cursor: drag.cursorNow,
      release: drag.release,
    }),
    [store, dispatch, drag],
  );
  useTraceKeys(session);
  // A button does what its key does.
  const press = useCallback((key: string): void => void runTraceKey(key, session), [session]);

  // Dust maps are already face-on columns; only a photo has a disc to find.
  const photo = subject?.kind === 'famous' ? images : null;
  const proposal = useDiscProposal(photo?.photoUrl, photo?.width);
  const proposed = useMemo(
    () =>
      proposal.state.status === 'done' && disc
        ? proposedShapes(proposal.state.finding, disc, alignment)
        : NO_SHAPES,
    [proposal.state, disc, alignment],
  );

  return (
    <CuratorShell
      trace
      held={unsaved}
      list={<TraceGalaxyListContainer />}
      panel={
        <>
          <TraceStatusBarContainer onKey={press} />
          <TraceSelectedContainer onKey={press} />
          <TraceArmListContainer />
          <TraceViewSectionContainer hasDust={!!images?.dust} onKey={press} />
          <TraceDiscSectionContainer proposal={photo ? proposal : null} shapes={proposed} />
        </>
      }
    >
      <TraceToolStripContainer onKey={press} />
      <div className={styles.panels}>
        {!images ? (
          <p className={styles.loading}>{error ?? 'Loading…'}</p>
        ) : drawing ? (
          <TraceDiscEditorContainer images={images} />
        ) : (
          <TracePanelsContainer images={images} drag={drag} proposed={proposed} />
        )}
      </div>
    </CuratorShell>
  );
}

export default memo(TraceAppContainer);
