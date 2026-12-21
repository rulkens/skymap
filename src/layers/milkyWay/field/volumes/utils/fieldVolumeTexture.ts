import type { FieldVolumesRenderer } from '../@types/FieldVolumesRenderer';
import type { FieldVolumeName } from '../@types/FieldVolumeName';

/** The volume's texture, or undefined until its bake has materialised it. Never allocates. */
export function fieldVolumeTexture(
  volumes: FieldVolumesRenderer,
  name: FieldVolumeName,
): GPUTexture | undefined {
  return volumes.resources.volumes.cache.get(name)?.texture;
}
