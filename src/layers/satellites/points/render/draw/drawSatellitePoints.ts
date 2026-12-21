import type { Ready } from '../../../../../@types/rendering/Ready';
import type { SatellitePointDef } from '../../@types/SatellitePointDef';
import type { SatellitePointFrame } from '../../@types/SatellitePointFrame';
import { createTrailOcclusionUniforms } from '../../../../../services/gpu/renderers/bodies/trailOcclusionUniforms';
import { liveSatelliteCount } from '../../utils/liveSatelliteCount';
import { satellitePointBindGroup } from '../../utils/satellitePointBindGroup';
import { writeSatelliteUniforms } from '../../utils/writeSatelliteUniforms';

// Written and uploaded within one call, so a module-wide scratch is never read stale.
const occlusion = createTrailOcclusionUniforms();

/** One dot per satellite of the uploaded sweep; nothing before an upload. */
export function drawSatellitePoints(
  pass: GPURenderPassEncoder,
  points: Ready<SatellitePointDef>,
  frame: SatellitePointFrame,
): void {
  const { device, pipelines, resources } = points;
  const instances = resources.instances.get('instances');
  const count = liveSatelliteCount(frame.sweep);
  if (instances === undefined || count === 0) return;
  occlusion.write(frame.occluders, frame.depth.frame, frame.viewportPx);
  device.queue.writeBuffer(resources.occluders, 0, occlusion.scratch);
  writeSatelliteUniforms(
    device,
    resources.uniforms,
    resources.scratch,
    frame,
    frame.dotRadiusPx,
    0,
  );
  pass.setPipeline(pipelines.dots);
  pass.setBindGroup(
    0,
    satellitePointBindGroup(
      device,
      resources.uniforms,
      resources.occluders,
      resources.profiles,
      frame.depth.view,
    ),
  );
  pass.setVertexBuffer(0, instances);
  pass.draw(6, count);
}
