import type { Resourced } from '../../../../../@types/rendering/Resourced';
import { resourcesFor } from '../../../../../services/gpu/resources/resourcesFor';
import type { FieldVolumesDef } from '../@types/FieldVolumesDef';
import { STAR_GRAIN_KEY } from '../data/starGrainVolume.constants';

/** The star grain's texture and the bake's scratch, materialised on the first call. */
export function starGrainResources(volumes: Resourced<FieldVolumesDef>) {
  return resourcesFor(volumes.device, volumes.resources.starGrain, STAR_GRAIN_KEY);
}
