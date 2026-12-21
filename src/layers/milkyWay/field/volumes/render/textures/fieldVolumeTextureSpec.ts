import { textureSpec } from '../../../../../../services/gpu/resources/textureSpec';
import type { FieldVolumeName } from '../../@types/FieldVolumeName';
import { FIELD_VOLUME_BAKES } from '../../data/fieldVolumeBakes.constants';

/** One baked noise volume: a cube of `size` texels, written by its bake kernel as a storage texture and sampled by the field. */
export function fieldVolumeTextureSpec(name: FieldVolumeName) {
  const { size } = FIELD_VOLUME_BAKES[name];
  return textureSpec(`galaxy:${name}Tex`, {
    size: [size, size, size],
    dimension: '3d',
    format: 'rgba8unorm',
    usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
  });
}
