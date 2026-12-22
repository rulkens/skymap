import type { UniformValues } from '../../../../@types/rendering/UniformValues';
import type { TERRAIN_PICK_MARKER_UNIFORMS } from '../render/uniforms/terrainPickMarkerUniforms';

/**
 * `TerrainPickMarkerUniforms`' fields: `vp` is the body-m slab's own eye-relative f32 reversed-Z
 * `view.vp`, `centreRelEyeM` the pick point minus the eye in body-fixed metres, `radiusM` the
 * gauge's user-set world radius, `camRight` / `camUp` the camera axes in the body's fixed axes
 * (the billboard's plane).
 */
export type TerrainPickMarkerUniformValues = UniformValues<typeof TERRAIN_PICK_MARKER_UNIFORMS>;
