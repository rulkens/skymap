import type { NamedBindGroupLayout } from '../../../../../../packages/shared/src/@types/rendering/pipelines/NamedBindGroupLayout';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import type { WeslBindingKind } from '../../../../../../packages/shared/src/@types/rendering/pipelines/WeslBindingKind';
import type { SurfaceTileVariantName } from './SurfaceTileVariantName';

/** One fragment entry per `surfaceEffectsKey`; `layout` is generated from the vertex module plus `fragment`. */
export type SurfaceTileVariant = {
  readonly name: SurfaceTileVariantName;
  readonly fragment: ShaderSource;
  readonly layout: NamedBindGroupLayout<{ readonly [name: string]: WeslBindingKind }>;
};
