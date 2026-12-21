import type { BindGroupLayoutSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import type { SurfaceTileVariantName } from './SurfaceTileVariantName';

/** One fragment entry per `surfaceEffectsKey`; `layout` is built from the vertex-shared entries plus `bindings`. */
export type SurfaceTileVariant = {
  readonly name: SurfaceTileVariantName;
  readonly fragment: ShaderSource;
  readonly bindings: readonly number[];
  readonly layout: BindGroupLayoutSpec;
};
