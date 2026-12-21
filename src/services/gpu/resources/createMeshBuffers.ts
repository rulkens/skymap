import type { MeshBuffers } from '../../../@types/rendering/resources/MeshBuffers';
import type { MeshBuffersSpec } from '../../../@types/rendering/resources/MeshBuffersSpec';

/** Uploads a mesh's vertex streams and indices; 32-bit indices stay 32-bit, any other array is 16-bit. */
export function createMeshBuffers(
  device: GPUDevice,
  spec: MeshBuffersSpec,
  label: string,
): MeshBuffers {
  const upload = (data: ArrayBufferView, usage: GPUBufferUsageFlags, name: string) => {
    const buffer = device.createBuffer({
      label: `${label}.${name}`,
      size: data.byteLength,
      usage: usage | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, data as GPUAllowSharedBufferSource);
    return buffer;
  };
  const { indices, ...streams } = spec.arrays as { indices: Uint16Array | Uint32Array } & Record<
    string,
    Float32Array
  >;
  const named = Object.fromEntries(
    Object.entries(streams).map(([name, data]) => [
      name,
      upload(data, GPUBufferUsage.VERTEX, name),
    ]),
  );
  return {
    ...named,
    vertex: Object.values(named),
    index: upload(indices, GPUBufferUsage.INDEX, 'indices'),
    indexFormat: indices instanceof Uint32Array ? 'uint32' : 'uint16',
    indexCount: indices.length,
  } as unknown as MeshBuffers;
}
