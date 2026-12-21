import type { Mat4 } from 'wgpu-matrix';
import type { FlowField } from './FlowField';

/** A committed velocity cube: its texture, the cube's model matrix (built once, read every draw), and the compute bind group over the shared buffers and its view. */
export type FlowFieldGpu = {
  field: FlowField;
  modelMatrix: Mat4;
  computeGroup: GPUBindGroup;
};
