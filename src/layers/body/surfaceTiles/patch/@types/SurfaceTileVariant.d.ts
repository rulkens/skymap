import type { BindGroupLayoutSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';

/** One fragment entry per `surfaceEffectsKey`; `layout` is built from the vertex-shared entries plus `bindings`. */
export type SurfaceTileVariant = {
  readonly fragment: ShaderSource;
  readonly bindings: readonly number[];
  readonly layout: BindGroupLayoutSpec;
};
