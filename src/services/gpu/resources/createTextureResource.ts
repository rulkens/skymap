import type { TextureSpec } from '../../../@types/rendering/resources/TextureSpec';

/** The GPU texture a texture spec describes, labelled with the spec's label. */
export function createTextureResource(device: GPUDevice, spec: TextureSpec): GPUTexture {
  return device.createTexture({ label: spec.label, ...spec.descriptor });
}
