import { useCallback } from 'react';
import { selectSettledCurves } from '../../state/document/selectSettledCurves';
import { curvePicked, hoverChanged } from '../../state/selection/selectionSlice';
import { useTraceDispatch, useTraceSelector } from '../../store/hooks';
import { TraceArmList } from '../../trace/components/TraceArmList/TraceArmList';

export function TraceArmListContainer() {
  const dispatch = useTraceDispatch();
  const curves = useTraceSelector(selectSettledCurves);
  const selected = useTraceSelector((s) => s.selection.curve);
  const hover = useTraceSelector((s) => s.selection.hover);
  const pick = useCallback((curve: number) => void dispatch(curvePicked(curve)), [dispatch]);
  const point = useCallback(
    (curve: number | null) => void dispatch(hoverChanged(curve)),
    [dispatch],
  );
  return (
    <TraceArmList
      curves={curves}
      selected={selected}
      hover={hover}
      onSelect={pick}
      onHover={point}
    />
  );
}
