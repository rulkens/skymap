import { textureSpec } from '../../../../../services/gpu/resources/textureSpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';
import { LUT_FORMAT } from '../../data/lutFormat.constants';

/** A 2D LUT the bakes write through a storage view and the shell samples. */
export function lutTexture(label: string, size: readonly [number, number]): TextureSpec {
  return textureSpec(label, {
    size: [size[0], size[1], 1],
    format: LUT_FORMAT,
    usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
  });
}
