import { useCallback, type ReactNode, memo } from 'react';
import { selectDisc } from '../../state/document/selectDisc';
import { doneToggled } from '../../state/document/documentSlice';
import { selectSettledDoc } from '../../state/document/selectSettledDoc';
import { reloadRequested } from '../../state/list/listSlice';
import { retryRequested } from '../../state/save/saveSlice';
import { useTraceDispatch, useTraceSelector } from '../../store/hooks';
import TraceStatusBar from '../../trace/components/TraceStatusBar/TraceStatusBar';

export type TraceStatusBarContainerProps = {
  readonly onKey: (key: string) => void;
};

function TraceStatusBarContainer({ onKey }: TraceStatusBarContainerProps): ReactNode {
  const dispatch = useTraceDispatch();
  const save = useTraceSelector((s) =>
    s.save.failed ? 'failed' : s.save.waiting || s.save.outstanding ? 'saving' : 'saved',
  );
  const failed = useTraceSelector((s) => s.save.failed);
  const retry = useCallback(() => void dispatch(retryRequested()), [dispatch]);
  const reload = useCallback(() => void dispatch(reloadRequested()), [dispatch]);
  const done = useTraceSelector((s) => selectSettledDoc(s).done ?? false);
  const savable = useTraceSelector((s) => selectDisc(s) !== null);
  const tool = useTraceSelector((s) =>
    s.selection.draft ? 'draw' : (s.selection.pending ?? 'select'),
  );
  const toggleDone = useCallback(() => void dispatch(doneToggled()), [dispatch]);
  const finish = useCallback(() => onKey('Enter'), [onKey]);
  return (
    <TraceStatusBar
      save={save}
      failed={failed}
      onRetry={retry}
      onReload={reload}
      done={done}
      savable={savable}
      tool={tool}
      onDone={toggleDone}
      onFinish={finish}
    />
  );
}

export default memo(TraceStatusBarContainer);
