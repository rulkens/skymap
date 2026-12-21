/**
 * Public surface of the filament renderer. Mirrors the methods the
 * pre-factory class exposed: upload / draw / clear / destroy.
 * Consumers see the identical shape; fade-in is now driven by
 * FadeRegistry (state.subsystems.fades) — the renderer reads the
 * per-frame opacity in `draw` and writes it into a per-handle GPU
 * fade buffer.
 */

import type { Mat4 } from 'wgpu-matrix';
import type { FilamentCloud } from '../../@types/FilamentCloud';
import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';

export type FilamentRenderer = {
  readonly label: string;
  upload(cloud: FilamentCloud): void;
  clear(): void;
  draw(
    pass: GPURenderPassEncoder,
    viewProj: Mat4,
    viewportPx: Vec2,
    pxPerRad: number,
    halfWidthPx: number,
    intensityScale: number,
    fadeOpacity: number,
    baseTint: Vec3,
    hotTint: Vec3,
  ): void;
  /** Every pipeline `draw` fetches. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
  destroy(): void;
};
