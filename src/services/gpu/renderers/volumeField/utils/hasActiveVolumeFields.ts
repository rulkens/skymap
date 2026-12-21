import type { VolumeFieldSettings } from '../../../../../@types/settings/VolumeFieldSettings';
import type { VolumeFieldRenderer } from '../@types/VolumeFieldRenderer';

/** True iff an uploaded field with intensity > 0 has a non-zero `fadeOpacityOf` (fade-out tail included). */
export function hasActiveVolumeFields<Id extends string>(
  renderer: VolumeFieldRenderer,
  settingsOf: (id: Id) => VolumeFieldSettings,
  fadeOpacityOf: (id: Id) => number,
): boolean {
  for (const id of renderer.resources.fields.keys() as IterableIterator<Id>) {
    if (settingsOf(id).intensity <= 0) continue;
    // Opacity is the sole visibility truth: `enabled` only seeds the fade target, so an enabled
    // field faded to 0 (deep zoom) costs no raymarch, and a fade-out tail still counts.
    if (fadeOpacityOf(id) > 0) return true;
  }
  return false;
}
