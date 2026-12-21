import type { ReadbackBufferSpec } from '../../../@types/rendering/resources/ReadbackBufferSpec';
import type { StorageBufferSpec } from '../../../@types/rendering/resources/StorageBufferSpec';
import type { UniformBufferSpec } from '../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../@types/rendering/resources/VertexBufferSpec';

const USAGE = {
  uniformBuffer: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  storageBuffer: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  vertexBuffer: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  readbackBuffer: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
};

export function createBufferResource(
  device: GPUDevice,
  spec: UniformBufferSpec | StorageBufferSpec | VertexBufferSpec | ReadbackBufferSpec,
): GPUBuffer {
  const buffer = device.createBuffer({
    label: spec.label,
    size: spec.bytes,
    usage: USAGE[spec.kind] | (spec.kind === 'storageBuffer' ? (spec.extraUsage ?? 0) : 0),
  });
  if ((spec.kind === 'storageBuffer' || spec.kind === 'vertexBuffer') && spec.initial) {
    device.queue.writeBuffer(buffer, 0, spec.initial as GPUAllowSharedBufferSource);
  }
  return buffer;
}
