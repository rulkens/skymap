import type { InterstellarDustSettings } from '../../@types/InterstellarDustSettings';
import { buildVolumeFieldSettings } from '../../../../utils/volume/buildVolumeFieldSettings';
import { EDENHOFER_DUST_ENTRY } from '../../sources/edenhofer-dust';
import { DUST_TARGET_SCALE } from '../../volume/data/dustTargetScale.constants';

const look = buildVolumeFieldSettings(EDENHOFER_DUST_ENTRY);

/**
 * Off by default until the owner rules otherwise; on, it dims the stars. The glow's look comes from
 * the source row; the density view takes the cosmic web's palette, by id, over the same mapping.
 * The extinction row's scale starts at the dust rows' shared downsample.
 */
export const initialState: InterstellarDustSettings = {
  enabled: false,
  view: 'extinction',
  extinction: { scale: DUST_TARGET_SCALE, densityScale: 1 },
  glow: look,
  density: { ...look, paletteId: 'inferno' },
};
