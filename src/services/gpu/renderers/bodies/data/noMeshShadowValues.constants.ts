import type { MeshBodyUniformValues } from '../@types/MeshBodyUniformValues';

/** The shadow fields of a body with no layer: slot −1 reads lit, the rest is never read. */
export const NO_MESH_SHADOW_VALUES = {
  shadowSlot: -1,
  shadowNormalOffsetM: 0,
  lightFromLocal: new Float32Array(16),
  shadowDepthBiasTexels: 0,
  shadowFilterRadiusTexels: 0,
  shadowFilterSide: 0,
} as const satisfies Partial<MeshBodyUniformValues>;
