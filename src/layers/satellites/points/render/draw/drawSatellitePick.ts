import type { Ready } from '../../../../../@types/rendering/Ready';
import type { SatellitePickDef } from '../../@types/SatellitePickDef';
import type { SatellitePointFrame } from '../../@types/SatellitePointFrame';
import type { SatellitePointRenderer } from '../../@types/SatellitePointRenderer';
import { createTrailOcclusionUniforms } from '../../../../../services/gpu/renderers/bodies/trailOcclusionUniforms';
import { SATELLITE_PICK_RADIUS_PX } from '../../data/satellitePickRadiusPx';
import { liveSatelliteCount } from '../../utils/liveSatelliteCount';
import { satellitePointBindGroup } from '../../utils/satellitePointBindGroup';
import { writeSatelliteUniforms } from '../../utils/writeSatelliteUniforms';

const occlusion = createTrailOcclusionUniforms();

/**
 * The dots' instances as pick ids, never narrower than the dot (a dot tuned large stays
 * clickable to its edge). `points` supplies the instances and profile table; `pickBase` is the
 * packed pick word of the layer (`packPickWord(pickCode, 0)`); `frame` is the pick window's.
 */
export function drawSatellitePick(
  pass: GPURenderPassEncoder,
  pick: Ready<SatellitePickDef>,
  points: SatellitePointRenderer,
  frame: SatellitePointFrame,
  pickBase: number,
): void {
  const { device, pipelines, resources } = pick;
  const instances = points.resources.instances.get('instances');
  const count = liveSatelliteCount(frame.sweep);
  if (instances === undefined || count === 0) return;
  occlusion.write(frame.occluders, frame.depth.frame, frame.viewportPx);
  device.queue.writeBuffer(resources.occluders, 0, occlusion.scratch);
  writeSatelliteUniforms(
    device,
    resources.uniforms,
    resources.scratch,
    frame,
    Math.max(SATELLITE_PICK_RADIUS_PX, frame.dotRadiusPx),
    pickBase,
  );
  pass.setPipeline(pipelines.pick);
  pass.setBindGroup(
    0,
    satellitePointBindGroup(
      device,
      resources.uniforms,
      resources.occluders,
      points.resources.profiles,
      frame.depth.view,
    ),
  );
  pass.setVertexBuffer(0, instances);
  pass.draw(6, count);
}
