import type { TextureSpec } from '../../../../../../@types/rendering/resources/TextureSpec';
import { textureSpec } from '../../../../resources/textureSpec';

/**
 * A body's contact mask, `src`-sized, with no mip chain: the contact-shadows pass samples mip 0
 * only. RENDER_ATTACHMENT is still required: copyExternalImageToTexture rejects a destination
 * without it, which silently leaves the mask all zeros.
 */
export function meshContactMaskTexture(id: string, src: ImageBitmap): TextureSpec {
  return textureSpec(`meshBody-contact-${id}`, {
    size: [src.width, src.height, 1],
    format: 'r8unorm',
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });
}
