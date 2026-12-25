import { useCallback, type ReactNode, memo } from 'react';
import type { TraceTool } from '../../../@types/trace/TraceTool';
import { selectSettledCurves } from '../../state/document/selectSettledCurves';
import { selectionChanged } from '../../state/selection/selectionSlice';
import { selectDrawing } from '../../state/view/selectDrawing';
import { useTraceDispatch, useTraceSelector } from '../../store/hooks';
import TraceToolStrip from '../../trace/components/TraceToolStrip/TraceToolStrip';

export type TraceToolStripContainerProps = {
  readonly onKey: (key: string) => void;
};

function TraceToolStripContainer({ onKey }: TraceToolStripContainerProps): ReactNode {
  const dispatch = useTraceDispatch();
  const curves = useTraceSelector(selectSettledCurves);
  const selection = useTraceSelector((s) => s.selection);
  const ready = useTraceSelector(
    (s) => s.subject.subject !== null && !selectDrawing(s) && !s.view.hidden,
  );
  // A stroke in hand has already pushed the document it started from.
  const canUndo = useTraceSelector(
    ({ document }) => document.history.past.length > (document.stroke === null ? 0 : 1),
  );
  const canRedo = useTraceSelector((s) => s.document.history.future.length > 0);
  const chooseTool = useCallback(
    (next: TraceTool): void => {
      dispatch(selectionChanged({ draft: null, pending: null }));
      if (next === 'draw') onKey('a');
      else if (next === 'join') onKey('o');
    },
    [dispatch, onKey],
  );
  const undo = useCallback(() => onKey('Undo'), [onKey]);
  const redo = useCallback(() => onKey('Redo'), [onKey]);
  const held = selection.curve === null ? undefined : curves[selection.curve];

  return (
    <TraceToolStrip
      active={selection.draft ? 'draw' : (selection.pending ?? 'select')}
      ready={ready}
      hasCurve={held !== undefined}
      hasNode={held !== undefined && selection.node !== null}
      canJoin={held !== undefined && curves.length > 1}
      canDelete={held !== undefined || selection.ellipse !== null || !!selection.draft}
      canUndo={canUndo}
      canRedo={canRedo}
      onTool={chooseTool}
      onKey={onKey}
      onUndo={undo}
      onRedo={redo}
    />
  );
}

export default memo(TraceToolStripContainer);
