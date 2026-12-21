/**
 * The one place a renderer's ad-hoc buffer is made (`device.createBuffer` is lint-banned in renderer
 * code). A byte count makes an empty buffer; a view makes one sized to it and filled with it.
 * `COPY_DST` is added when `source` is a view, so the write below is always legal.
 */
export function gpuBuffer(
  device: GPUDevice,
  label: string,
  usage: GPUBufferUsageFlags,
  source: number | ArrayBufferView,
): GPUBuffer {
  if (typeof source === 'number') return device.createBuffer({ label, size: source, usage });
  const buffer = device.createBuffer({
    label,
    size: source.byteLength,
    usage: usage | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(buffer, 0, source as GPUAllowSharedBufferSource);
  return buffer;
}
