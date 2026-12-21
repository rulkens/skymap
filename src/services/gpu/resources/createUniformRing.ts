import type { UniformRingSpec } from '../../../@types/rendering/resources/UniformRingSpec';
import { VIEW_SLOT_COUNT } from '../../../utils/gpu/createViewSlotUniformRing';

export function createUniformRing(device: GPUDevice, spec: UniformRingSpec): GPUBuffer[] {
  return Array.from({ length: VIEW_SLOT_COUNT }, (_, slot) =>
    device.createBuffer({
      label: `${spec.label}-slot${slot}`,
      size: spec.bytes,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }),
  );
}
