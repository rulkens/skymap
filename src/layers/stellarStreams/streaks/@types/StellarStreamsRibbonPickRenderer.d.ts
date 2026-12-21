import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { StellarStreamMeta } from '../../catalog/@types/StellarStreamMeta';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';

export type StellarStreamsRibbonPickRenderer = {
  /** Builds the ribbon segments from the meta's centrelines. */
  upload(meta: readonly StellarStreamMeta[]): void;
  /** Frees the segment buffer; `draw` stamps nothing after. */
  clear(): void;
  /** Stamps every stream's ribbon into the NEAR0 pick target, or only `focusedStream`'s (−1 = all). */
  draw(
    pass: GPURenderPassEncoder,
    rebasedVp: Float32Array,
    viewportPx: Readonly<Vec2>,
    pxPerRad: number,
    eye: Readonly<Vec3>,
    focusedStream: number,
  ): void;
  /** Every pipeline `draw` fetches. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
  destroy(): void;
};
