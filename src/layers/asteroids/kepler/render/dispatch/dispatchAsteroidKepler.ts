import type { Vec4 } from '../../../../../../packages/shared/src/@types/math/Vec4';
import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { AsteroidKeplerDef } from '../../@types/AsteroidKeplerDef';
import type { AsteroidKeplerFrame } from '../../@types/AsteroidKeplerFrame';
import type { AsteroidKeplerRows } from '../../@types/AsteroidKeplerRows';
import { ASTEROID_CLASSES } from '../../../../../data/asteroids/asteroidClasses';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { KEPLER_UNIFORM_LAYOUT } from '../../data/keplerUniformLayout.constants';
import { KEPLER_WORKGROUP_SIZE } from '../../data/keplerWorkgroupSize.constants';

/** Solves and culls every row of `rows` for `frame`. The caller clears `rows.draws`' instance count in the encoder first. */
export const dispatchAsteroidKepler: DispatchFn<
  AsteroidKeplerDef,
  [rows: AsteroidKeplerRows, frame: AsteroidKeplerFrame]
> = (pass, solver, rows, frame) => {
  const { device, pipelines, resources } = solver;
  const dt = frame.simJd - rows.epochJd;
  const whole = Math.trunc(dt);
  const lanes = (of: (cls: (typeof ASTEROID_CLASSES)[number]) => number) =>
    [...ASTEROID_CLASSES.map(of), 0].slice(0, 4) as Vec4;
  writeUniformBuffer(device, resources.uniforms, KEPLER_UNIFORM_LAYOUT, {
    dtWholeDays: whole,
    dtFracDays: dt - whole,
    count: rows.count,
    selectedRow: frame.selectedRow,
    sunFromCamAu: frame.sunFromCamAu,
    maxPhaseDimMag: frame.maxPhaseDimMag,
    classFade: lanes((cls) => frame.classFade[cls]),
    hLimitCenti: lanes((cls) => frame.hLimitCenti[cls]),
    exposure: lanes((cls) => frame.exposure[cls]),
    minFlux: lanes((cls) => frame.minFlux[cls]),
  });
  pass.setPipeline(pipelines.solve);
  pass.setBindGroup(0, rows.computeGroup);
  pass.dispatchWorkgroups(Math.ceil(rows.count / KEPLER_WORKGROUP_SIZE));
};
