import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/** One mesh body's ground-contact decal: the greyscale mask and its uniforms, made only for an asset that ships a mask. */
export type MeshContactSpecs = {
  mask: TextureSpec;
  uniforms: UniformBufferSpec;
};
