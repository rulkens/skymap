/**
 * encodeDustMapPass — the primary galaxy's dust slice splatted into
 * `dustMapTex` (`dustMap.wesl`, additive, four depth-sliced optical depths),
 * the map both the dust transmit pass and the JWST view read.
 *
 * Encoded on every frame the field encodes, dust or not: a skipped pass would
 * leave the last frame's dust in the map, and an empty clear of a reduced
 * target costs less than tracking whether it holds any.
 */
import { beginClearPass } from '../../../../services/gpu/lib/beginClearPass';

export function encodeDustMapPass({
  enc,
  timestampWrites,
  targetView,
  pipeline,
  bindGroup,
  instanceCount,
  firstInstance = 0,
  loadOp = 'clear',
}: {
  readonly enc: GPUCommandEncoder;
  readonly timestampWrites?: GPURenderPassTimestampWrites;
  readonly targetView: GPUTextureView;
  readonly pipeline: GPURenderPipeline;
  /** The group `createFieldPipelines.sync` produced for THIS encode, against this frame's own resources. */
  readonly bindGroup: GPUBindGroup;
  /** The primary's dust component count — zero still clears. */
  readonly instanceCount: number;
  /** The shader adds its dust offset to `@builtin(instance_index)`, which includes this. */
  readonly firstInstance?: number;
  /** `'load'` adds this draw to what the map holds: a later span of a direction-cache build. */
  readonly loadOp?: GPULoadOp;
}): void {
  const pass = beginClearPass(enc, 'galaxy:dustMapPass', targetView, timestampWrites, 0, loadOp);
  // Chrome warns on a zero-instance draw ("instance count of 0 is unusual"), so skip it.
  if (instanceCount > 0) {
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.draw(6, instanceCount, 0, firstInstance);
  }
  pass.end();
}
