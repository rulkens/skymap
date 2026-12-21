/**
 * DebugViewsSection — the four debug-view crossfade weights and the sliders
 * that tune them, grouped by what each drives (`DEBUG_VIEW_SLIDER_GROUPS`:
 * Dust, ISM map, Bubble, Orientation). A view weight is in [0,1]: 0 is pure
 * galaxy, 1 the debug layer alone, and the four blend independently —
 * `RenderSettings` carries the crossfade contract.
 */
import type { ReactNode } from 'react';
import { useAppDispatch, useAppSelector } from '../../state/hooks';
import { sectionToggled } from '../../state/slices/uiSlice';
import CollapsibleSection from '../../../../../src/components/common/CollapsibleSection/CollapsibleSection';
import { DEBUG_VIEW_SLIDER_GROUPS } from '../../data/debugViewSliderGroups';
import RenderSliderGroups from '../RenderSliderGroups/RenderSliderGroups';
import styles from './DebugViewsSection.module.css';

function DebugViewsSection(): ReactNode {
  const dispatch = useAppDispatch();
  const open = useAppSelector((state) => state.ui.openSections.debugViews);

  return (
    <CollapsibleSection
      title="DEBUG VIEWS"
      open={open}
      onToggle={() => dispatch(sectionToggled('debugViews'))}
    >
      <div className={styles.root}>
        <RenderSliderGroups groups={DEBUG_VIEW_SLIDER_GROUPS} />
      </div>
    </CollapsibleSection>
  );
}

export default DebugViewsSection;
