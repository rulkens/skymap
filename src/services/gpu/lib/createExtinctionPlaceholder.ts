/**
 * createExtinctionPlaceholder — what a consumer binds while `sampledColour(EXTINCTION_TARGET_ID)`
 * is null. WebGPU zero-fills a new texture and code 0 decodes to τ = 0: nothing dims, no branch.
 * It is 1×1, so consumers clamp texel coordinates to `textureDimensions`: an out-of-bounds load
 * may return w = 1, a nonzero column.
 */
export function createExtinctionPlaceholder(device: GPUDevice, label: string): GPUTexture {
  return device.createTexture({
    label: `${label}-extinction-placeholder`,
    size: { width: 1, height: 1, depthOrArrayLayers: 1 },
    format: 'rgba32uint',
    usage: GPUTextureUsage.TEXTURE_BINDING,
  });
}
