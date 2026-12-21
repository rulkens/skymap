import type { UniformValues } from '../../@types/UniformValues';
import type { EARTH_SURFACE_UNIFORMS } from '../data/earthSurfaceUniforms.constants';

/** `EarthSurfaceUniforms`' fields, named as the shader names them. */
export type EarthSurfaceUniformValues = UniformValues<typeof EARTH_SURFACE_UNIFORMS>;
