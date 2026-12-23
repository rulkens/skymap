import { useCallback } from 'react';
import { selectDisc } from '../../state/document/selectDisc';
import { doneToggled } from '../../state/document/documentSlice';
import { selectSettledDoc } from '../../state/document/selectSettledDoc';
import { useTraceDispatch, useTraceSelector } from '../../store/hooks';
import { TraceStatusBar } from '../../trace/components/TraceStatusBar';

export function TraceStatusBarContainer({ onKey }: { onKey: (key: string) => void }) {
  const dispatch = useTraceDispatch();
  const save = useTraceSelector((s) =>
    s.save.error ? 'failed' : s.save.waiting || s.save.outstanding ? 'saving' : 'saved',
  );
  const error = useTraceSelector((s) => s.save.error);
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
      error={error}
      done={done}
      savable={savable}
      tool={tool}
      onDone={toggleDone}
      onFinish={finish}
    />
  );
}
