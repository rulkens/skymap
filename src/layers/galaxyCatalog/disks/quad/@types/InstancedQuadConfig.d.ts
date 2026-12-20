/**
 * InstancedQuadConfig — construction-time config for
 * `createInstancedQuadRenderer`.
 */

import type { BindGroupLayoutSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import type { AtlasConfig } from './AtlasConfig';
import type { BlendMode } from './BlendMode';
import type { CapacityStrategy } from './CapacityStrategy';

export type InstancedQuadConfig = {
  /** Human-readable label prefix for GPU resource labels and shader
   *  compile errors. The factory builds `${label}-pipeline`, `${label}-uniforms`, `${label}-instances`
   *  so each consumer's labels stay distinguishable in devtools. */
  label: string;
  /** Vertex shader, linked at build time by `weslStaticPlugin`; a module-level const per consumer. */
  vertexSource: ShaderSource;
  /** Fragment shader — same convention as `vertexSource`. */
  fragmentSource: ShaderSource;
  /** The consumer's `@group(0)` layout: binding 0 the uniforms, plus the atlas bindings
   *  `atlas` declares. A module-level const (layout identity is the sharing key). */
  uniformsLayout: BindGroupLayoutSpec;
  /** Atlas binding shape. Present → 3-binding BGL with `bindAtlas`;
   *  absent → 1-binding BGL with the bind group prebuilt at
   *  construction. */
  atlas?: AtlasConfig;
  /** Instance buffer capacity strategy. */
  capacity: CapacityStrategy;
  /** Color target blend mode. All three current consumers use
   *  `'additive'`. */
  blend: BlendMode;
  /** Colour-target format the pipeline writes into. All three current
   *  consumers target the HDR offscreen `'rgba16float'`. Named `targetFormat`
   *  (not `format`) so it never reads as a `GpuContext.format`, which is
   *  always the swap-chain format. */
  targetFormat: GPUTextureFormat;
  /**
   * Number of physical `@group(0)` buffer+bindGroup copies to allocate,
   * indexed by `draw()`'s `viewSlot` arg. Defaults to 1 (single shared
   * buffer, `viewSlot` ignored) — every consumer except TexturedDiskRenderer.
   *
   * TexturedDiskRenderer passes `VIEW_SLOT_COUNT` (Task 13b, Ruling 6): its
   * consumer, `texturedDisksPass`, is on the black-hole lens's sky-cubemap
   * capture roster, whose several `draw()` calls (one per captured face, one
   * for the real view, all before one `submit()`) each carry a DIFFERENT
   * `viewProj`/`viewport`/`camPos`. A single shared `@group(0)` buffer would
   * keep only the last call's bytes at `submit()` time — the same
   * writeBuffer/submit race `createViewSlotUniformRing` closes for the other
   * roster renderers. This factory's `@group(0)` also carries the atlas/
   * hi-res-array bindings (unlike the pure-uniform BGLs those renderers
   * ring), so it rolls its own per-slot buffer+bindGroup array rather than
   * reusing that ring directly — see `instancedQuadRenderer.ts`'s doc.
   *
   * The instance buffer (the disk list itself) is NOT ringed: `disks` is
   * computed once per frame from the real camera, upstream of the capture
   * sweep (`diskPlannerWalk.runFrame`, before `executeFrame`), so every
   * `draw()` call this frame re-uploads byte-identical instance bytes —
   * repeated identical writes commute, so one shared instance buffer is
   * correct (same reasoning `starCatalogRenderer` uses for its per-frame-
   * constant camera-scalar writes).
   */
  viewSlotCount?: number;
};
