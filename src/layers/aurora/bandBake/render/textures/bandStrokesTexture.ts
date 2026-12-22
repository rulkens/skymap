import { textureSpec } from '../../../../../services/gpu/resources/textureSpec';
import { BAND_FINE_SIZE } from '../../data/bandBake.constants';

/** The curtain lines rastered at the fine fluid's size, which its two seeds read. */
export const BAND_STROKES_TEXTURE = textureSpec({
  size: [...BAND_FINE_SIZE],
  format: 'r16float',
  usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
});
