import type { Resourced } from '../../../../../@types/rendering/Resourced';
import { resourcesFor } from '../../../../../services/gpu/resources/resourcesFor';
import type { FieldVolumesDef } from '../@types/FieldVolumesDef';
import { STAR_GRAIN_KEY } from '../data/starGrainVolume.constants';

/** The star-grain bake's scratch, materialised on the first call; `bakeStarGrain` frees it after each bake. */
export function starGrainScratch(volumes: Resourced<FieldVolumesDef>) {
  return resourcesFor(volumes.device, volumes.resources.starGrainScratch, STAR_GRAIN_KEY);
}
