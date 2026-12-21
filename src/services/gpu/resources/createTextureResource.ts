import type { TextureSpec } from '../../../@types/rendering/resources/TextureSpec';

export function createTextureResource(device: GPUDevice, spec: TextureSpec): GPUTexture {
  return device.createTexture({ label: spec.label, ...spec.descriptor });
}
