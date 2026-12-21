import type { Mat4 } from 'wgpu-matrix';

/** The committed velocity cube as a frame reads it, assembled by `flowFieldGpu`: the cube's model matrix and the compute bind group over the shared buffers and its texture. */
export type FlowFieldGpu = {
  readonly modelMatrix: Mat4;
  readonly computeGroup: GPUBindGroup;
};
