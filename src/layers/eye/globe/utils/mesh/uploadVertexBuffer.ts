/** A vertex buffer holding `data`; the caller destroys it. */
export function uploadVertexBuffer(
  device: GPUDevice,
  label: string,
  data: Float32Array,
): GPUBuffer {
  const buffer = device.createBuffer({
    label,
    size: data.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(buffer, 0, data);
  return buffer;
}
