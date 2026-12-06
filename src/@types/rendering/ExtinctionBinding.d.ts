import type { SlabView } from '../engine/frame/SlabView';

/**
 * A star consumer's extinction bind group: the `extinction` row's view (binding 0, a
 * `texture_2d<u32>`) and `extinctionKRgb(rv)` (binding 1, a `vec3f` uniform), both VERTEX and FRAGMENT.
 */
export type ExtinctionBinding = {
  readonly layout: GPUBindGroupLayout;
  /**
   * The row as `view` samples it this frame; the τ = 0 placeholder when it reads `null` or the
   * step declares no `samples` (a capture face, the pick).
   */
  bindGroupFor(view: SlabView, rv: number): GPUBindGroup;
  destroy(): void;
};
