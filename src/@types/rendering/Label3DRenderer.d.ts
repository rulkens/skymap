import type { LegacyRenderer } from './LegacyRenderer';
import type { Label3D } from './Label3D';
import type { Vec2 } from '../../../packages/shared/src/@types/math/Vec2';
import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';

/**
 * Label3DRenderer — the shared world-geometry text renderer (spec §9.1).
 * Draws any number of labels, each with its own arc placement, font, and
 * repeat count, following `labelRenderer`'s per-label-storage /
 * per-glyph-instance buffer split.
 */
export type Label3DRenderer = LegacyRenderer & {
  setLabels(labels: readonly Label3D[]): void;
  draw(
    pass: GPURenderPassEncoder,
    viewProj: Float32Array,
    viewportPx: Vec2,
    pxPerRad: number,
  ): void;
  glyphCount(): number;
  destroy(): void;
  /** Every pipeline `draw` fetches; the pass declares them. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
};
