import { textureSpec } from '../../../../../services/gpu/resources/textureSpec';
import { BAND_FRAMES } from '../../../band/data/auroraBand.constants';
import { BAND_FINE_SIZE } from '../../data/bandBake.constants';

/** `AuroraBand.footprint`, a texel per fine cell and stage. */
export const BAND_FOOTPRINT_TEXTURE = textureSpec({
  size: [...BAND_FINE_SIZE, BAND_FRAMES],
  dimension: '3d',
  format: 'rgba8unorm',
  usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
});
