import { WORKGROUP } from '../data/bandBake.constants';

/** Records one dispatch of a bake pipeline over a grid of cells. */
export function runOverCells(
  pass: GPUComputePassEncoder,
  pipeline: GPUComputePipeline,
  group: GPUBindGroup,
  [across, rows]: readonly [number, number],
): void {
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, group);
  pass.dispatchWorkgroups(Math.ceil(across / WORKGROUP), Math.ceil(rows / WORKGROUP));
}
