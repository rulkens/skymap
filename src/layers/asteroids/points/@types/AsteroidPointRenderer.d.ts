/**
 * AsteroidPointRenderer — one additive dot per row the Kepler solver kept, into the depthless HDR
 * target, drawn indirect from its `visible` list; draws nothing until the solver has rows.
 */
import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';
import type { AsteroidPointFrame } from './AsteroidPointFrame';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';

export type AsteroidPointRenderer = LegacyRenderer & {
  draw(pass: GPURenderPassEncoder, frame: AsteroidPointFrame): void;
  /** The same dots as pick words, into the overlay pick target; `frame` is the pick window's. */
  drawPick(pass: GPURenderPassEncoder, frame: AsteroidPointFrame): void;
  /** Every pipeline `draw` fetches. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
  /** Every pipeline `drawPick` fetches. */
  readonly pick: LegacyRenderer;
};
