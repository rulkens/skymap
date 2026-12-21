/** A compute bind-group layout of read_write storage buffers at `slots`, for explicit (never 'auto') layouts. */
export function createStorageBindGroupLayout(
  device: GPUDevice,
  label: string,
  slots: readonly number[],
): GPUBindGroupLayout {
  return device.createBindGroupLayout({
    label,
    entries: slots.map((binding) => ({
      binding,
      visibility: GPUShaderStage.COMPUTE,
      buffer: { type: 'storage' as const },
    })),
  });
}
