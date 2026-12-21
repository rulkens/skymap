import { createResource } from '../../../../../services/gpu/resources/createResource';
import { textureSpec } from '../../../../../services/gpu/resources/textureSpec';
import { LUT_FORMAT } from '../../data/lutFormat';

export function createAtmosphereLut(
  device: GPUDevice,
  label: string,
  size: readonly [number, number],
): GPUTexture {
  return createResource(
    device,
    textureSpec(label, {
      size: [size[0], size[1], 1],
      format: LUT_FORMAT,
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    }),
  );
}
