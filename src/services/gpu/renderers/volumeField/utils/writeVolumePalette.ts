import type { ScalarFieldPaletteId } from '../../../../../../packages/shared/src/@types/data/volume/ScalarFieldPaletteId';
import {
  buildPaletteLut,
  PALETTE_LUT_SIZE,
} from '../../../../../../packages/shared/src/data/volume/scalarFieldPalettes';

export function writeVolumePalette(
  device: GPUDevice,
  texture: GPUTexture,
  id: ScalarFieldPaletteId,
): void {
  device.queue.writeTexture(
    { texture },
    buildPaletteLut(id),
    { bytesPerRow: PALETTE_LUT_SIZE * 4 },
    { width: PALETTE_LUT_SIZE, height: 1, depthOrArrayLayers: 1 },
  );
}
