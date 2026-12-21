/**
 * Public surface of the Local Bubble shell renderer: buffers + pipeline for
 * the baked cavity-wall mesh, drawn as an additive Fresnel shell.
 */

import type { ShellMesh } from '../../@types/ShellMesh';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';

export type LocalBubbleRenderer = {
  readonly label: string;
  upload(mesh: ShellMesh): void;
  /** True once a drawable mesh is committed; `localBubblePass` draws nothing before. */
  hasMesh(): boolean;
  /** Frees the GPU vertex/index buffers uploaded by `upload`; `hasMesh()` is false after. */
  clearMesh(): void;
  draw(
    pass: GPURenderPassEncoder,
    viewProj: Float32Array,
    eyeMpc: Readonly<Vec3>,
    opacity: number,
  ): void;
  /** Every pipeline `draw` fetches: the uploaded mesh's, none before an upload. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
  destroy(): void;
};
