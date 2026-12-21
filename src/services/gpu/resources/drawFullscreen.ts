/** One fullscreen triangle through `pipeline`, group 0 bound to `bindGroup`. */
export function drawFullscreen(
  pass: GPURenderPassEncoder,
  pipeline: GPURenderPipeline,
  bindGroup: GPUBindGroup,
): void {
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, bindGroup);
  pass.draw(3);
}
