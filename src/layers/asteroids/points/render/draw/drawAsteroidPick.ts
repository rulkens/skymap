import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { AsteroidKeplerRows } from '../../../kepler/@types/AsteroidKeplerRows';
import type { AsteroidPickDef } from '../../@types/AsteroidPickDef';
import type { AsteroidPointFrame } from '../../@types/AsteroidPointFrame';
import { uploadTrailOcclusion } from '../../../../../services/gpu/renderers/bodies/uploadTrailOcclusion';
import { ASTEROID_POINT_STYLE } from '../../data/asteroidPointStyle';
import { asteroidPointBindGroup } from '../../utils/asteroidPointBindGroup';
import { writeAsteroidUniforms } from '../../utils/writeAsteroidUniforms';

/**
 * The same dots as pick words, `pickRadiusPx` wide; `pickBase` is the packed pick word of
 * row 0 (`packSelection(pickCode, PICK_SENTINEL_OFFSET)`), `frame` the pick window's.
 */
export const drawAsteroidPick: DrawFn<
  AsteroidPickDef,
  [rows: AsteroidKeplerRows, frame: AsteroidPointFrame, pickBase: number]
> = (pass, pick, rows, frame, pickBase) => {
  const { device, pipelines, resources } = pick;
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
    () => ASTEROID_POINT_STYLE.pickRadiusPx,
    pickBase,
  );
  pass.setPipeline(pipelines.pick);
  pass.setBindGroup(
    0,
    asteroidPointBindGroup(device, resources.uniforms, resources.occluders, frame.depth.view, rows),
  );
  pass.drawIndirect(rows.draws, 0);
};
