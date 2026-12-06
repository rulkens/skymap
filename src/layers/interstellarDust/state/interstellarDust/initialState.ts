/**
 * Off by default until the owner rules otherwise; on, it dims the stars. The glow's look comes from
 * the source row; the density view takes the cosmic web's palette, by id, over the same mapping.
 * The extinction row's scale starts at the dust rows' shared downsample.
 */

import type { InterstellarDustSettings } from '../../@types/InterstellarDustSettings';
import { buildVolumeFieldSettings } from '../../../../utils/volume/buildVolumeFieldSettings';
import { EDENHOFER_DUST_ENTRY } from '../../sources/edenhofer-dust';
import { DUST_TARGET_SCALE } from '../../volume/data/dustTargetScale';

const look = { ...buildVolumeFieldSettings(EDENHOFER_DUST_ENTRY), intensity: 1 };

export const initialState: InterstellarDustSettings = {
  enabled: false,
  view: 'extinction',
  extinctionScale: DUST_TARGET_SCALE,
  extinctionDensityScale: 1,
  glow: look,
  density: { ...look, paletteId: 'inferno' },
};
