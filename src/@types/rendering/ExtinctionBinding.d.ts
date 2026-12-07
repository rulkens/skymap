import type { SlabView } from '../engine/frame/SlabView';
import type { ExtinctionSettings } from '../settings/ExtinctionSettings';

/**
 * A star consumer's extinction bind group: the `extinction` row's view (binding 0, a
 * `texture_2d<u32>`) and the law's kRgb from `settings.extinction` (binding 1, a `vec3f` uniform), both
 * VERTEX and FRAGMENT. It takes the whole settings cluster, so a new knob of the law never reaches
 * a caller.
 */
export type ExtinctionBinding = {
  readonly layout: GPUBindGroupLayout;
  /**
   * The row as `view` samples it this frame; the τ = 0 placeholder when it reads `null` or the
   * step declares no `samples` (a capture face, the pick).
   */
  bindGroupFor(view: SlabView, extinction: ExtinctionSettings): GPUBindGroup;
  destroy(): void;
};
