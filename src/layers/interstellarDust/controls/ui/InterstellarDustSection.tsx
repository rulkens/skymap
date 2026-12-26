/**
 * InterstellarDustSection — the SettingsPanel section: the Layer's switch on the header and the
 * view select inside, bound to the same setting as the DebugPanel's, whose sliders stay there.
 * Props only; `memo`'d so an unrelated parent re-render bails out.
 */

import { memo } from 'react';
import CollapsibleSection from '../../../../components/SettingsPanel/CollapsibleSection';
import styles from '../../../../components/SettingsPanel/SettingsPanel.module.css';
import type { InterstellarDustView } from '../../@types/InterstellarDustView';
import { DUST_VIEW_OPTIONS } from '../data/dustViewOptions.constants';
import { DUST_VIEW_LABELS } from '../data/dustViewLabels.constants';

export type InterstellarDustSectionProps = {
  title: string;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  view: InterstellarDustView;
  onViewChange: (view: InterstellarDustView) => void;
};

function InterstellarDustSection({
  title,
  enabled,
  onEnabledChange,
  view,
  onViewChange,
}: InterstellarDustSectionProps) {
  return (
    <CollapsibleSection title={title} headerToggle={enabled} onHeaderToggleChange={onEnabledChange}>
      <div className={styles.panelRow}>
        <label htmlFor="interstellar-dust-view">View</label>
        <select
          id="interstellar-dust-view"
          className={styles.modeSelect}
          value={view}
          onChange={(e) => onViewChange(e.target.value as InterstellarDustView)}
        >
          {DUST_VIEW_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {DUST_VIEW_LABELS[option]}
            </option>
          ))}
        </select>
      </div>
    </CollapsibleSection>
  );
}

export default memo(InterstellarDustSection);
