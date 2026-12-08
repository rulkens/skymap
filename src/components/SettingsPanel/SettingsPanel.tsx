/**
 * SettingsPanel — the desktop settings HUD: the shared Panel chrome around
 * `SettingsSections`, with the Tier chip in the header strip.
 */

import { memo } from 'react';
import type { ReactNode } from 'react';
import { Panel } from '../common/Panel/Panel';
import TierChipContainer from '../containers/TierChipContainer';
import { SettingsSections } from './SettingsSections';
import type { Layer } from '../../@types/engine/layer/Layer';

export type SettingsPanelProps = {
  layers: readonly Layer<string, unknown>[];
};

export const SettingsPanel = memo(function SettingsPanel({
  layers,
}: SettingsPanelProps): ReactNode {
  return (
    <Panel title="Settings" ariaLabel="Renderer settings" headerExtra={<TierChipContainer />}>
      <SettingsSections layers={layers} />
    </Panel>
  );
});
