/**
 * Off by default until the owner rules otherwise, the glow too. The glow's look comes from the
 * source row; the extinction row's scale starts at the dust rows' shared downsample.
 */

import type { InterstellarDustSettings } from '../../@types/InterstellarDustSettings';
import { buildVolumeFieldSettings } from '../../../../utils/volume/buildVolumeFieldSettings';
import { EDENHOFER_DUST_ENTRY } from '../../sources/edenhofer-dust';
import { DUST_TARGET_SCALE } from '../../volume/data/dustTargetScale';

export const initialState: InterstellarDustSettings = {
  enabled: false,
  showGlow: false,
  extinctionScale: DUST_TARGET_SCALE,
  extinctionDensityScale: 1,
  glow: { ...buildVolumeFieldSettings(EDENHOFER_DUST_ENTRY), intensity: 1 },
};
