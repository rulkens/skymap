import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { OrbitTrailDef } from '../../@types/OrbitTrailDef';
import type { OrbitTrailDrawArgs } from '../../@types/OrbitTrailDrawArgs';
import { RIBBON_SEGMENTS } from '../../../../../../data/bodies/orbitTrailConstants';
import { MAX_ORBIT_TRAILS } from '../../data/maxOrbitTrails.constants';
import { writeVertices } from '../../../../../../utils/gpu/writeVertices';
import { bindGroup } from '../../../../resources/bindGroup';
import { uploadTrailOcclusion } from '../../uploadTrailOcclusion';
import { ORBIT_TRAIL_VERTEX_LAYOUT } from '../layouts/orbitTrailVertexLayout';
import { ORBIT_TRAIL_LAYOUT } from '../layouts/orbitTrailLayout';

/**
 * Pack the first `count` rows of `columns` and draw them as ribbons; `impostor` (declared only
 * while the overlay is on) adds the debug overlay over the same geometry. Zero draws nothing; a
 * count past `MAX_ORBIT_TRAILS` throws.
 */
export const drawOrbitTrails: DrawFn<OrbitTrailDef, [args: OrbitTrailDrawArgs]> = (
  pass,
  trails,
  args,
) => {
  const { columns, count, viewportPx, occluders, depth, impostor } = args;
  if (count === 0) return;
  if (count < 0 || count > MAX_ORBIT_TRAILS) {
    throw new Error(`drawOrbitTrails: count (${count}) is outside 0..${MAX_ORBIT_TRAILS}`);
  }
  const { device, pipelines, resources } = trails;

  writeVertices(device, resources.instances, ORBIT_TRAIL_VERTEX_LAYOUT[0], columns, count);
  uploadTrailOcclusion(device, resources.occluders, occluders, depth.frame, viewportPx);

  // `cachedBindGroup` keys on the depth view: a group holding a destroyed texture is a validation error, on iOS a silently dropped frame.
  pass.setBindGroup(
    0,
    bindGroup(device, ORBIT_TRAIL_LAYOUT, { occ: resources.occluders, sceneDepth: depth.view }),
  );
  pass.setVertexBuffer(0, resources.instances);
  pass.setPipeline(pipelines.ribbon);
  pass.draw(RIBBON_SEGMENTS * 6, count, 0, 0);
  // A lens over the real trail, not a replacement: same vertex count so it lands on the geometry.
  if (impostor) {
    pass.setPipeline(impostor.pipelines.impostor);
    pass.draw(RIBBON_SEGMENTS * 6, count, 0, 0);
  }
};
