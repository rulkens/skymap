/**
 * InterstellarDustSettings — the dust Layer's one settings cluster. `enabled` is its one show key
 * (`layerSwitchRows` needs exactly one); `view` picks what it shows, so the two volume looks carry
 * no second `enabled`. Only the extinction view dims the stars.
 */

import type { VolumeFieldSettings } from '../../../@types/settings/VolumeFieldSettings';
import type { InterstellarDustView } from './InterstellarDustView';

export type InterstellarDustSettings = {
  enabled: boolean;
  view: InterstellarDustView;
  extinction: {
    /** The extinction row's downsample: 2 is half resolution. */
    scale: number;
    /** Multiplies the decoded density before it becomes optical depth. */
    densityScale: number;
  };
  glow: Omit<VolumeFieldSettings, 'enabled' | 'intensity'>;
  density: Omit<VolumeFieldSettings, 'enabled' | 'intensity'>;
};
