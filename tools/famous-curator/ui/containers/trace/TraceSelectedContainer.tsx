import { useCallback, type ReactNode, memo } from 'react';
import { centreParts } from '../../../../../src/utils/galaxy/structure/centreParts';
import { curveWidthSet, strokeEnded } from '../../state/document/documentSlice';
import { selectCentre } from '../../state/document/selectCentre';
import { selectCurves } from '../../state/document/selectCurves';
import { selectSettledCurves } from '../../state/document/selectSettledCurves';
import { useTraceDispatch, useTraceSelector, useTraceStore } from '../../store/hooks';
import TraceSelected from '../../trace/components/TraceSelected/TraceSelected';
import { meanWidth } from '../../trace/utils/meanWidth';

export type TraceSelectedContainerProps = {
  readonly onKey: (key: string) => void;
};

function TraceSelectedContainer({ onKey }: TraceSelectedContainerProps): ReactNode {
  const dispatch = useTraceDispatch();
  const store = useTraceStore();
  const curves = useTraceSelector(selectSettledCurves);
  const index = useTraceSelector((s) => s.selection.curve);
  const held = index === null ? undefined : curves[index];
  // The width slider's own stroke is the one the panel follows.
  const widened = useTraceSelector((s) =>
    s.document.stroke === 'width' ? selectCurves(s)[s.selection.curve ?? -1] : undefined,
  );
  const outline = useTraceSelector((s) => {
    const centre = selectCentre(s);
    const picked = s.selection.ellipse === null ? undefined : centre[s.selection.ellipse];
    if (!picked) return null;
    return centreParts(centre).bar === picked ? 'bar' : 'bulge';
  });
  const setWidth = useCallback(
    (width: number): void => {
      const { selection, view } = store.getState();
      if (selection.curve === null || view.hidden) return;
      dispatch(curveWidthSet({ curve: selection.curve, width }));
    },
    [dispatch, store],
  );
  const endWidth = useCallback(() => void dispatch(strokeEnded()), [dispatch]);
  const widthOf = widened ?? held;

  return (
    <TraceSelected
      kind={held?.kind ?? null}
      parent={held?.parent ? curves.findIndex((c) => c.id === held.parent) + 1 : null}
      width={widthOf ? meanWidth(widthOf) : null}
      points={held?.nodes.length ?? null}
      outline={outline}
      onKey={onKey}
      onWidth={setWidth}
      onWidthEnd={endWidth}
    />
  );
}

export default memo(TraceSelectedContainer);
