import type { Ready } from '../../../../../@types/rendering/Ready';
import type { AsteroidKeplerRows } from '../../../kepler/@types/AsteroidKeplerRows';
import type { AsteroidPickDef } from '../../@types/AsteroidPickDef';
import type { AsteroidPointFrame } from '../../@types/AsteroidPointFrame';
import { createTrailOcclusionUniforms } from '../../../../../services/gpu/renderers/bodies/trailOcclusionUniforms';
import { ASTEROID_POINT_STYLE } from '../../data/asteroidPointStyle';
import { asteroidPointBindGroup } from '../../utils/asteroidPointBindGroup';
import { writeAsteroidUniforms } from '../../utils/writeAsteroidUniforms';

const occlusion = createTrailOcclusionUniforms();

/**
 * The same dots as pick words, `pickRadiusPx` wide; `pickBase` is the packed pick word of
 * row 0 (`packSelection(pickCode, PICK_SENTINEL_OFFSET)`), `frame` the pick window's.
 */
export function drawAsteroidPick(
  pass: GPURenderPassEncoder,
  pick: Ready<AsteroidPickDef>,
  rows: AsteroidKeplerRows,
  frame: AsteroidPointFrame,
  pickBase: number,
): void {
  const { device, pipelines, resources } = pick;
  occlusion.write(frame.occluders, frame.depth.frame, frame.viewportPx);
  device.queue.writeBuffer(resources.occluders, 0, occlusion.scratch);
  writeAsteroidUniforms(
    device,
    resources.uniforms,
    resources.scratch,
    frame,
    () => ASTEROID_POINT_STYLE.pickRadiusPx,
    pickBase,
  );
  pass.setPipeline(pipelines.pick);
  pass.setBindGroup(
    0,
    asteroidPointBindGroup(device, resources.uniforms, resources.occluders, frame.depth.view, rows),
  );
  pass.drawIndirect(rows.draws, 0);
}
