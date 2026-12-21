import type { ReactNode } from 'react';
import { useAppDispatch, useAppSelector } from '../../state/hooks';
import { sectionToggled } from '../../state/slices/uiSlice';
import { PERF_SLIDER_GROUPS } from '../../data/perfSliderGroups';
import CollapsibleSection from '../../../../../src/components/common/CollapsibleSection/CollapsibleSection';
import RenderSliderGroups from '../RenderSliderGroups/RenderSliderGroups';
import { perfCopyPayload } from './utils/perfCopyPayload';

/**
 * the PERFORMANCE (LOD) knobs, clustered by the render target or
 * tier each one drives (`PERF_SLIDER_GROUPS`). The copy payload is derived
 * from the same table, so a new knob lands in both.
 */
function PerfSection(): ReactNode {
  const dispatch = useAppDispatch();
  const render = useAppSelector((state) => state.render);
  const lod = useAppSelector((state) => state.lod);
  const open = useAppSelector((state) => state.ui.openSections.perf);

  return (
    <CollapsibleSection
      title="PERFORMANCE (LOD)"
      open={open}
      onToggle={() => dispatch(sectionToggled('perf'))}
      copyPayload={perfCopyPayload(PERF_SLIDER_GROUPS, lod, render)}
    >
      <RenderSliderGroups groups={PERF_SLIDER_GROUPS} />
    </CollapsibleSection>
  );
}

export default PerfSection;
