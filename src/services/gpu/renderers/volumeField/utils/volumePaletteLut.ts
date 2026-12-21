import type { Resourced } from '../../../../../@types/rendering/Resourced';
import type { VolumeFieldDef } from '../@types/VolumeFieldDef';
import type { ScalarFieldPaletteId } from '../../../../../../packages/shared/src/@types/data/volume/ScalarFieldPaletteId';
import type { VolumeFieldRenderer } from '../@types/VolumeFieldRenderer';
import { resourcesFor } from '../../../resources/resourcesFor';
import { writeVolumePalette } from './writeVolumePalette';

/** The strip texture of `paletteId`'s colours, filled the first time it is asked for. */
export function volumePaletteLut(
  renderer: Resourced<VolumeFieldDef>,
  paletteId: ScalarFieldPaletteId,
): GPUTexture {
  const { palettes } = renderer.resources;
  const fresh = !palettes.cache.has(paletteId);
  const { lut } = resourcesFor(renderer.device, palettes, paletteId);
  if (fresh) writeVolumePalette(renderer.device, lut, paletteId);
  return lut;
}
