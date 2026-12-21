import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { OrbitTrailDef } from '../../@types/OrbitTrailDef';
import type { OrbitTrailDrawArgs } from '../../@types/OrbitTrailDrawArgs';
import { RIBBON_SEGMENTS } from '../../../../../../data/bodies/orbitTrailConstants';
import { ORBIT_TRAIL_INSTANCE_FLOATS } from '../../data/orbitTrailInstanceFloats.constants';
import { ORBIT_TRAIL_VIEWPORT_FLOAT } from '../../data/orbitTrailViewportFloat.constants';
import { bindGroup } from '../../../../resources/bindGroup';
import { uploadTrailOcclusion } from '../../uploadTrailOcclusion';
import { ensureBufferBytes } from '../../../../resources/ensureBufferBytes';
import { ORBIT_TRAIL_INSTANCE_STRIDE } from '../../data/orbitTrailInstanceStride.constants';
import { ORBIT_TRAIL_LAYOUT } from '../layouts/orbitTrailLayout';

/**
 * Draw the first `count` packed records of `instances` as ribbons, growing the instance buffer to
 * fit; `impostor` (declared only while the overlay is on) adds the debug overlay over the same geometry. Zero draws nothing; a count the packed array cannot back throws.
 */
export const drawOrbitTrails: DrawFn<OrbitTrailDef, [args: OrbitTrailDrawArgs]> = (
  pass,
  trails,
  args,
) => {
  const { instances, count, occluders, depth, impostor } = args;
  if (count === 0) return;
  const slots = instances.length / ORBIT_TRAIL_INSTANCE_FLOATS;
  if (count < 0 || count > slots) {
    throw new Error(
      `drawOrbitTrails: count (${count}) does not fit the packed instances array (${instances.length} floats, ${slots} slots)`,
    );
  }
  const { device, pipelines, resources } = trails;

  const buffer = ensureBufferBytes(
    device,
    resources.instances,
    count * ORBIT_TRAIL_INSTANCE_STRIDE,
  );
  device.queue.writeBuffer(buffer, 0, instances, 0, count * ORBIT_TRAIL_INSTANCE_FLOATS);
  uploadTrailOcclusion(
    device,
    resources.occluders,
    occluders,
    depth.frame,
    instances.subarray(ORBIT_TRAIL_VIEWPORT_FLOAT, ORBIT_TRAIL_VIEWPORT_FLOAT + 2),
  );

  // `cachedBindGroup` keys on the depth view: a group holding a destroyed texture is a validation error, on iOS a silently dropped frame.
  pass.setBindGroup(
    0,
    bindGroup(device, ORBIT_TRAIL_LAYOUT, { occ: resources.occluders, sceneDepth: depth.view }),
  );
  pass.setVertexBuffer(0, buffer);
  pass.setPipeline(pipelines.ribbon);
  pass.draw(RIBBON_SEGMENTS * 6, count, 0, 0);
  // A lens over the real trail, not a replacement: same vertex count so it lands on the geometry.
  if (impostor) {
    pass.setPipeline(impostor.pipelines.impostor);
    pass.draw(RIBBON_SEGMENTS * 6, count, 0, 0);
  }
};
