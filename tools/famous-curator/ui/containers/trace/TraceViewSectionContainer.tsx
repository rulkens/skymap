import { useCallback } from 'react';
import type { TraceViewSettings } from '../../../@types/trace/TraceViewSettings';
import { settingsChanged } from '../../state/view/viewSlice';
import { useTraceDispatch, useTraceSelector } from '../../store/hooks';
import { TraceViewSection } from '../../trace/components/TraceViewSection/TraceViewSection';

type TraceViewSectionContainerProps = {
  hasDust: boolean;
  onKey: (key: string) => void;
};

export function TraceViewSectionContainer({ hasDust, onKey }: TraceViewSectionContainerProps) {
  const dispatch = useTraceDispatch();
  const view = useTraceSelector((s) => s.view.settings);
  const hidden = useTraceSelector((s) => s.view.hidden);
  const hasTrace = useTraceSelector((s) => s.document.base.traceCurves.length > 0);
  const toggleHidden = useCallback(() => onKey('Tab'), [onKey]);
  const change = useCallback(
    (patch: Partial<TraceViewSettings>) => void dispatch(settingsChanged(patch)),
    [dispatch],
  );
  return (
    <TraceViewSection
      view={view}
      hidden={hidden}
      onToggleHidden={toggleHidden}
      hasDust={hasDust}
      hasTrace={hasTrace}
      onView={change}
    />
  );
}
