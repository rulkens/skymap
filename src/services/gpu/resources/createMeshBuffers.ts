import type { MeshBuffers } from '../../../@types/rendering/resources/MeshBuffers';
import type { MeshBuffersSpec } from '../../../@types/rendering/resources/MeshBuffersSpec';

/** Uploads a mesh's vertex streams and indices; 32-bit indices stay 32-bit, any other array is 16-bit. */
export function createMeshBuffers(device: GPUDevice, spec: MeshBuffersSpec): MeshBuffers {
  const upload = (data: ArrayBufferView, usage: GPUBufferUsageFlags, suffix: string) => {
    const buffer = device.createBuffer({
      label: `${spec.label}-${suffix}`,
      size: data.byteLength,
      usage: usage | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, data as GPUAllowSharedBufferSource);
    return buffer;
  };
  return {
    vertex: spec.vertex.map((data, slot) => upload(data, GPUBufferUsage.VERTEX, `vbo${slot}`)),
    index: upload(spec.indices, GPUBufferUsage.INDEX, 'ibo'),
    indexFormat: spec.indices instanceof Uint32Array ? 'uint32' : 'uint16',
    indexCount: spec.indices.length,
  };
}
