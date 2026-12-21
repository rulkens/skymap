import { drawMesh } from '../../../../services/gpu/resources/drawMesh';
import type { MeshBuffers } from '../../../../@types/rendering/resources/MeshBuffers';

/**
 * The unit sphere once per pipeline, in order. A MULTIPLY/ADD pair is MULTIPLY strictly BEFORE
 * ADD, or the multiply would attenuate this body's own in-scatter. An absent pipeline is skipped.
 */
export function drawShellMesh(
  pass: GPURenderPassEncoder,
  mesh: MeshBuffers,
  bindGroup: GPUBindGroup,
  pipelines: readonly (GPURenderPipeline | undefined)[],
): void {
  pass.setBindGroup(0, bindGroup);
  for (const pipeline of pipelines) {
    if (pipeline === undefined) continue;
    pass.setPipeline(pipeline);
    drawMesh(pass, mesh);
  }
}
