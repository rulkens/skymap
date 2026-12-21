export function bufferEntry(
  binding: number,
  visibility: GPUShaderStageFlags,
  type: GPUBufferBindingType,
): GPUBindGroupLayoutEntry {
  return { binding, visibility, buffer: { type } };
}
