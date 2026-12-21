import { ismMapResident } from '../../ismMap/resident/utils/ismMapResident';
import type { FieldRig } from '../@types/FieldRig';
import { fieldVolumesBaked } from '../../volumes/utils/fieldVolumesBaked';

/** True when the field has what it samples: the noise volumes and star grain baked and the ISM textures resident. Read off the GPU, never a flag. */
export function fieldDrawable(rig: FieldRig): boolean {
  return fieldVolumesBaked(rig.volumes) && ismMapResident(rig.ism);
}
