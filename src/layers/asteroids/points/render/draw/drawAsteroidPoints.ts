import type { Ready } from '../../../../../@types/rendering/Ready';
import type { AsteroidKeplerRows } from '../../../kepler/@types/AsteroidKeplerRows';
import type { AsteroidPointDef } from '../../@types/AsteroidPointDef';
import type { AsteroidPointFrame } from '../../@types/AsteroidPointFrame';
import { uploadTrailOcclusion } from '../../../../../services/gpu/renderers/bodies/uploadTrailOcclusion';
import { asteroidPointBindGroup } from '../../utils/asteroidPointBindGroup';
import { writeAsteroidUniforms } from '../../utils/writeAsteroidUniforms';

/** The kept dots, one indirect draw over the solver's list; each class at its own `dotRadiusPx`. */
export function drawAsteroidPoints(
  pass: GPURenderPassEncoder,
  points: Ready<AsteroidPointDef>,
  rows: AsteroidKeplerRows,
  frame: AsteroidPointFrame,
): void {
  const { device, pipelines, resources } = points;
  uploadTrailOcclusion(
    device,
    resources.occluders,
    frame.occluders,
    frame.depth.frame,
    frame.viewportPx,
  );
  writeAsteroidUniforms(
    device,
    resources.uniforms,
    resources.scratch,
    frame,
    (cls) => frame.classLook[cls].dotRadiusPx,
    0,
  );
  pass.setPipeline(pipelines.dots);
  pass.setBindGroup(
    0,
    asteroidPointBindGroup(device, resources.uniforms, resources.occluders, frame.depth.view, rows),
  );
  pass.drawIndirect(rows.draws, 0);
}
