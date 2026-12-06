/**
 * InterstellarDustSection — the SettingsPanel section: the Layer's switch on the header and the glow
 * view's switch inside. Props only; `memo`'d so an unrelated parent re-render bails out.
 */

import { memo } from 'react';
import CollapsibleSection from '../../../../components/SettingsPanel/CollapsibleSection';
import styles from '../../../../components/SettingsPanel/SettingsPanel.module.css';

export type InterstellarDustSectionProps = {
  title: string;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  showGlow: boolean;
  onShowGlowChange: (showGlow: boolean) => void;
};

function InterstellarDustSection({
  title,
  enabled,
  onEnabledChange,
  showGlow,
  onShowGlowChange,
}: InterstellarDustSectionProps) {
  return (
    <CollapsibleSection title={title} headerToggle={enabled} onHeaderToggleChange={onEnabledChange}>
      <div className={styles.panelRow}>
        <label htmlFor="toggle-interstellar-dust-glow">Show glow</label>
        <input
          id="toggle-interstellar-dust-glow"
          type="checkbox"
          className={styles.toggle}
          checked={showGlow}
          onChange={(e) => onShowGlowChange(e.target.checked)}
        />
      </div>
    </CollapsibleSection>
  );
}

export default memo(InterstellarDustSection);
