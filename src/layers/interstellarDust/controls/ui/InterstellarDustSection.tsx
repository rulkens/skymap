/**
 * InterstellarDustSection — the SettingsPanel section: the Layer's switch on the header. What it
 * shows is the DebugPanel's view select. Props only; `memo`'d so an unrelated parent re-render
 * bails out.
 */

import { memo } from 'react';
import CollapsibleSection from '../../../../components/SettingsPanel/CollapsibleSection';

export type InterstellarDustSectionProps = {
  title: string;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
};

function InterstellarDustSection({
  title,
  enabled,
  onEnabledChange,
}: InterstellarDustSectionProps) {
  return (
    <CollapsibleSection title={title} headerToggle={enabled} onHeaderToggleChange={onEnabledChange}>
      {null}
    </CollapsibleSection>
  );
}

export default memo(InterstellarDustSection);
