import type { UniformValues } from '../../../../@types/rendering/UniformValues';
import type { EARTH_SURFACE_UNIFORMS } from '../render/uniforms/earthSurfaceUniforms';

/** `EarthSurfaceUniforms`' fields, named as the shader names them. */
export type EarthSurfaceUniformValues = UniformValues<typeof EARTH_SURFACE_UNIFORMS>;
