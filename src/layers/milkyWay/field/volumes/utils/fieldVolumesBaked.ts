import type { FieldVolumesRenderer } from '../@types/FieldVolumesRenderer';
import { FIELD_VOLUME_NAMES } from '../data/fieldVolumeNames.constants';
import { fieldVolumeTexture } from './fieldVolumeTexture';
import { starGrainTexture } from './starGrainTexture';

/** True once every volume is resident: the bake's whole outcome, read off the GPU objects, never a flag. */
export function fieldVolumesBaked(volumes: FieldVolumesRenderer): boolean {
  return (
    FIELD_VOLUME_NAMES.every((name) => fieldVolumeTexture(volumes, name) !== undefined) &&
    starGrainTexture(volumes) !== undefined
  );
}
