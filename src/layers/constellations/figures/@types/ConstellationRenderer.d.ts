/**
 * Public surface of the constellation stick-figure renderer. A thin sibling of
 * `FilamentRenderer` — same instanced-quad thick-line technique, additive HDR
 * target, and per-frame fade opacity — but fed by the CPU-resident
 * `ConstellationsArtifact` (line segments between real stars) rather than a
 * binary point/segment cloud.
 *
 * `upload` caches the ABSOLUTE-position instance data ONCE from the artifact
 * (the segment set is static — a tier-agnostic `constellations.json`),
 * converting each endpoint's parsecs to world Mpc. `draw` re-expresses that data
 * camera-relative (`pos − camPos`) into the instance buffer each frame and
 * pairs it with the caller's f64-rebased view-projection — the `starPointsPass`
 * precision seam. `hasData` gates the pass's draw (the slot commit uploads).
 */

import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ConstellationsArtifact } from './ConstellationsArtifact';

export type ConstellationRenderer = {
  readonly label: string;
  /** Cache the absolute-position instance data from the artifact's segments (once). */
  upload(artifact: ConstellationsArtifact): void;
  /** True once a drawable segment set is committed — the pass's draw gate. */
  hasData(): boolean;
  /** Frees the instance buffer `upload` built; `hasData()` is false until the next upload. */
  clear(): void;
  draw(
    pass: GPURenderPassEncoder,
    viewProj: Float32Array,
    viewportPx: Vec2,
    pxPerRad: number,
    halfWidthPx: number,
    intensity: number,
    fadeOpacity: number,
    camPos: Vec3,
    lineColor: Vec3,
  ): void;
  /** Every pipeline `draw` fetches. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
  destroy(): void;
};
