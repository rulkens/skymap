import type { SatelliteColors } from '../../@types/SatelliteColors';
import type { SatellitePointRenderer } from '../@types/SatellitePointRenderer';
import { writeInstances } from '../../../../utils/gpu/writeInstances';
import { SATELLITE_PROFILES } from '../data/satelliteProfiles';
import { SATELLITE_PROFILE_LAYOUT } from '../data/satelliteProfileLayout.constants';

/**
 * Replaces the GPU profile table: one row per `SATELLITE_PROFILES` entry at its code, colours
 * from `colors` (tunable), area and glint gain from the table. Rows past it stay as last written
 * (zero from creation). Never between encoded passes.
 */
export function writeSatelliteProfiles(
  points: SatellitePointRenderer,
  colors: SatelliteColors,
): void {
  const { device, resources } = points;
  const count = SATELLITE_PROFILES.length;
  const color = new Float32Array(count * 3);
  SATELLITE_PROFILES.forEach(({ id }, code) => color.set(colors[id], code * 3));
  // Runs on a colour-tuning change, not per frame: a local array beats a held scratch.
  const words = new Float32Array((count * SATELLITE_PROFILE_LAYOUT.size) / 4);
  writeInstances(
    SATELLITE_PROFILE_LAYOUT,
    words,
    {
      color,
      areaM2: SATELLITE_PROFILES.map((p) => p.areaM2),
      glintGain: SATELLITE_PROFILES.map((p) => p.glintGain),
    },
    count,
  );
  device.queue.writeBuffer(resources.profiles, 0, words as GPUAllowSharedBufferSource);
}
