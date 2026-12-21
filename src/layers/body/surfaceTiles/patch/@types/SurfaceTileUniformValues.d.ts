import type { UniformValues } from '../../../@types/UniformValues';
import type { SURFACE_TILE_UNIFORMS } from '../data/surfaceTileUniforms';

/** `SurfaceTileUniforms`' fields, named as the shader names them. */
export type SurfaceTileUniformValues = UniformValues<typeof SURFACE_TILE_UNIFORMS>;
