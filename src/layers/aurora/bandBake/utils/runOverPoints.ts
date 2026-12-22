import { LINE_WORKGROUP } from '../data/bandBake.constants';

/** Records one dispatch of a bake pipeline over the line points. */
export function runOverPoints(
  pass: GPUComputePassEncoder,
  pipeline: GPUComputePipeline,
  group: GPUBindGroup,
  pointCount: number,
): void {
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, group);
  pass.dispatchWorkgroups(Math.ceil(pointCount / LINE_WORKGROUP));
}
