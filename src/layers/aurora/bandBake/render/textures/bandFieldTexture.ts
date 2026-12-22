import { textureSpec } from '../../../../../services/gpu/resources/textureSpec';
import {
  BAND_FRAMES,
  BAND_HEIGHT_CELLS,
  BAND_WIDTH_CELLS,
} from '../../../band/data/auroraBand.constants';

/** `AuroraBand.field`, a texel per band cell and stage. */
export const BAND_FIELD_TEXTURE = textureSpec({
  size: [BAND_WIDTH_CELLS, BAND_HEIGHT_CELLS, BAND_FRAMES],
  dimension: '3d',
  format: 'rgba16float',
  usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
});
