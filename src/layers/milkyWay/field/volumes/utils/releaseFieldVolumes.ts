import { releaseKeyed } from '../../../../../services/gpu/resources/releaseKeyed';
import type { FieldVolumesRenderer } from '../@types/FieldVolumesRenderer';

/** Frees the baked volumes; a partly failed bake leaves some keys resident and this frees those too. */
export function releaseFieldVolumes(volumes: FieldVolumesRenderer): void {
  releaseKeyed(volumes.resources.volumes);
}
