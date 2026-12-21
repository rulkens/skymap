import type { ScalarFieldPaletteId } from '../../../../../../packages/shared/src/@types/data/volume/ScalarFieldPaletteId';
import type { VolumeFieldGpu } from '../@types/VolumeFieldGpu';
import { writeVolumePalette } from './writeVolumePalette';

/** Re-upload `field`'s LUT in place when the setting moved off what it holds. */
export function syncVolumePalette(
  device: GPUDevice,
  field: VolumeFieldGpu,
  paletteId: ScalarFieldPaletteId,
): void {
  if (paletteId === field.residentPaletteId) return;
  writeVolumePalette(device, field.paletteTexture, paletteId);
  field.residentPaletteId = paletteId;
}
