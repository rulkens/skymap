import type { GpuVolume } from '../../../../@types/rendering/GpuVolume';
import type { DustVolume } from '../../volume/@types/DustVolume';
import { EDENHOFER_DUST_ENTRY } from '../../sources/edenhofer-dust';

/**
 * The slot's pyramid as the glow marches it: a copy with the glow's own gain, so the slot's volume
 * stays at gain 1 for the extinction. Dividing by the populated range's ceiling stretches it over
 * the contrast window; at gain 1 the codes all sit under t 0.06, so contrast 1.05 cut the whole
 * map and the slider flipped the glow off instead of thinning it.
 */
export function dustGlowVolume(volume: DustVolume): GpuVolume {
  return { ...volume, gain: volume.gain / EDENHOFER_DUST_ENTRY.valueCeiling };
}
