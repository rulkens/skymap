/**
 * InterstellarDustSettings — the dust Layer's one settings cluster. `enabled` is its one show key
 * (`layerSwitchRows` needs exactly one); `showGlow` switches the glow view inside it, so the glow's
 * own `VolumeFieldSettings` carries no second `enabled`.
 */

import type { VolumeFieldSettings } from '../../../@types/settings/VolumeFieldSettings';

export type InterstellarDustSettings = {
  enabled: boolean;
  showGlow: boolean;
  /** The extinction row's downsample: 2 is half resolution. */
  extinctionScale: number;
  /** Multiplies the decoded density before it becomes optical depth. */
  extinctionDensityScale: number;
  glow: Omit<VolumeFieldSettings, 'enabled'>;
};
