import { ismMapResident } from '../../ismMap/resident/utils/ismMapResident';
import type { FieldRig } from '../@types/FieldRig';
import type { FieldState } from '../@types/FieldState';
import { fieldVolumesBaked } from '../../volumes/utils/fieldVolumesBaked';

/**
 * True when the field has what it samples: its model committed, the noise volumes and star grain baked and the
 * ISM textures resident and the first map landed (the ledger records `ismMap` only when its
 * fluid run completes, so a field still building its first map draws nothing). The GPU half is read off the GPU, never a flag; it can be ready before
 * the model (both start together), so the commit is checked too.
 */
export function fieldDrawable(rig: FieldRig, state: FieldState): boolean {
  return (
    state.committed !== null &&
    fieldVolumesBaked(rig.volumes) &&
    ismMapResident(rig.ism) &&
    state.ledger.keys.has('ismMap')
  );
}
