/**
 * encodeSplatPass — one additive Gaussian-mixture splat (one instanced quad
 * per component, `fieldSplat/`'s field variant or `hiiSplat/`'s HII variants)
 * into its own reduced-resolution target — the smooth field, `hii:extras`,
 * and every HII tier share this encoding, differing only in label,
 * timing slot, target, pipeline, bind group and instance range. `firstInstance`
 * lets a tier draw its own span of the SHARED `hiiComps.getBuffer()`
 * with no shader change — `@builtin(instance_index)` includes the offset.
 */
import { beginClearPass } from '../../../../services/gpu/lib/beginClearPass';

export function encodeSplatPass({
  enc,
  label,
  timestampWrites,
  targetView,
  pipeline,
  bindGroup,
  instanceCount,
  firstInstance = 0,
  loadOp = 'clear',
}: {
  readonly enc: GPUCommandEncoder;
  readonly label: string;
  readonly timestampWrites?: GPURenderPassTimestampWrites;
  readonly targetView: GPUTextureView;
  /** A `layout: 'auto'` bind group only satisfies the pipeline it was derived from, so the caller must pass its OWN pipeline/bindGroup pair — field, `hii:young`, `hii:shells`/`hii:dig` and `hii:extras` each draw through a different one. */
  readonly pipeline: GPURenderPipeline;
  /** The group `createFieldPipelines.sync` produced for THIS encode, against this frame's own resources. */
  readonly bindGroup: GPUBindGroup;
  readonly instanceCount: number;
  /** `@builtin(instance_index)` includes this offset (WebGPU's own contract), so a sub-range draw needs no shader change. */
  readonly firstInstance?: number;
  /** `'load'` adds this draw to what the target holds: a later span of a direction-cache build. */
  readonly loadOp?: GPULoadOp;
}): void {
  const pass = beginClearPass(enc, label, targetView, timestampWrites, 0, loadOp);
  // A cache span of a short list can be empty, and Chrome warns on a
  // zero-instance draw; the pass still clears.
  if (instanceCount > 0) {
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.draw(6, instanceCount, 0, firstInstance);
  }
  pass.end();
}
