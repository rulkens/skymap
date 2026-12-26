import type { IndexBufferSpec } from '../../../@types/rendering/resources/IndexBufferSpec';
import type { ReadbackBufferSpec } from '../../../@types/rendering/resources/ReadbackBufferSpec';
import type { StorageBufferSpec } from '../../../@types/rendering/resources/StorageBufferSpec';
import type { UniformBufferSpec } from '../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../@types/rendering/resources/VertexBufferSpec';
import { UNIFORM_SLOT_STRIDE } from './uniformSlotStride';

const USAGE = {
  uniformBuffer: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  storageBuffer: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  vertexBuffer: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  indexBuffer: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
  readbackBuffer: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
};

/** The usage flags a storage spec's named uses add. */
function storageUses(spec: StorageBufferSpec): GPUBufferUsageFlags {
  return (
    (spec.indirect ? GPUBufferUsage.INDIRECT : 0) |
    (spec.vertex ? GPUBufferUsage.VERTEX : 0) |
    (spec.copySource ? GPUBufferUsage.COPY_SRC : 0)
  );
}

/** The GPU buffer a uniform, storage, vertex or index buffer spec describes, named `label`; a slotted uniform's slot may not exceed the slot stride. */
export function createBufferResource(
  device: GPUDevice,
  spec:
    | UniformBufferSpec
    | StorageBufferSpec
    | VertexBufferSpec
    | IndexBufferSpec
    | ReadbackBufferSpec,
  label: string,
): GPUBuffer {
  if (
    spec.kind === 'uniformBuffer' &&
    spec.slots !== undefined &&
    spec.bytes > UNIFORM_SLOT_STRIDE
  ) {
    throw new Error(
      `${label}: a slot of ${spec.bytes} bytes exceeds the ${UNIFORM_SLOT_STRIDE}-byte stride`,
    );
  }
  const buffer = device.createBuffer({
    label,
    size:
      spec.kind === 'uniformBuffer' && spec.slots !== undefined
        ? spec.slots * UNIFORM_SLOT_STRIDE
        : spec.bytes,
    usage: USAGE[spec.kind] | (spec.kind === 'storageBuffer' ? storageUses(spec) : 0),
  });
  if (spec.kind !== 'readbackBuffer' && spec.initial) {
    device.queue.writeBuffer(buffer, 0, spec.initial as GPUAllowSharedBufferSource);
  }
  return buffer;
}
