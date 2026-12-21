// No binding 8 (whole-globe normal map): patches take their normal from the height field, and
// compositing both would shade the same relief twice.
export const SURFACE_TILE_FRAGMENT_LAYOUT_ENTRIES: Readonly<
  Record<number, GPUBindGroupLayoutEntry>
> = {
  3: { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  5: { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  6: { binding: 6, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  7: { binding: 7, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  9: { binding: 9, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  10: { binding: 10, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  // Horizon angle bytes, `textureLoad`ed and decoded per post (`lib/horizonLookup.wesl`).
  11: {
    binding: 11,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'unfilterable-float' },
  },
};
