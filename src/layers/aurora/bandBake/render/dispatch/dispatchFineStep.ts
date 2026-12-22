import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { BAND_FINE_SIZE, FINE_CYCLES } from '../../data/bandBake.constants';
import { runOverCells } from '../../utils/runOverCells';
import { runOverPoints } from '../../utils/runOverPoints';
import { CARRIER_OF_LAYOUT } from '../layouts/fineFluid/carrierOfLayout';
import { CARRY_DYE_LAYOUT } from '../layouts/fineFluid/carryDyeLayout';
import { RETURN_DYE_LAYOUT } from '../layouts/fineFluid/returnDyeLayout';
import { CORRECT_DYE_LAYOUT } from '../layouts/fineFluid/correctDyeLayout';
import { ADVECT_POINTS_LAYOUT } from '../layouts/fineFluid/advectPointsLayout';
import { CARRY_VELOCITY_LAYOUT } from '../layouts/fineFluid/carryVelocityLayout';
import { RETURN_VELOCITY_LAYOUT } from '../layouts/fineFluid/returnVelocityLayout';
import { CORRECT_VELOCITY_LAYOUT } from '../layouts/fineFluid/correctVelocityLayout';
import { dispatchProjection } from './dispatchProjection';

/** One fine step: the dye and the points ride the carrier, then the fine velocity does. `held` is
 * which of the two point and dye buffers they are in; the step leaves them in the other. */
export const dispatchFineStep: DispatchFn<
  BandBakeDef,
  [run: BandBakeRun, block: GPUBuffer, held: 0 | 1]
> = (pass, baker, run, block, held) => {
  const { device, pipelines } = baker;
  const { fine, work, dyes, points } = run;
  const moving = { fine: block, carrier: work.carrier, velocityIn: fine.velocity[0] };
  const [from, into] = [dyes[held], dyes[1 - held]!];
  runOverCells(
    pass,
    pipelines.carrierOf,
    bindGroup(device, CARRIER_OF_LAYOUT, {
      fine: block,
      velocityIn: fine.velocity[0],
      background: work.background,
      velocityOut: work.carrier,
    }),
    BAND_FINE_SIZE,
  );
  runOverCells(
    pass,
    pipelines.carryDye,
    bindGroup(device, CARRY_DYE_LAYOUT, {
      ...moving,
      dyeIn: from,
      dyeOut: work.dyeCarried,
    }),
    BAND_FINE_SIZE,
  );
  runOverCells(
    pass,
    pipelines.returnDye,
    bindGroup(device, RETURN_DYE_LAYOUT, {
      ...moving,
      dyeIn: work.dyeCarried,
      dyeOut: work.dyeReturned,
    }),
    BAND_FINE_SIZE,
  );
  runOverCells(
    pass,
    pipelines.correctDye,
    bindGroup(device, CORRECT_DYE_LAYOUT, {
      ...moving,
      dyeIn: from,
      carried: work.dyeCarried,
      returned: work.dyeReturned,
      dyeOut: into,
    }),
    BAND_FINE_SIZE,
  );
  runOverPoints(
    pass,
    pipelines.advectPoints,
    bindGroup(device, ADVECT_POINTS_LAYOUT, {
      ...moving,
      pointsIn: points[held],
      pointsOut: points[1 - held]!,
    }),
    run.output.pointCount,
  );
  const carried = fine.velocity[1];
  runOverCells(
    pass,
    pipelines.carryVelocity,
    bindGroup(device, CARRY_VELOCITY_LAYOUT, {
      ...moving,
      velocityOut: carried,
    }),
    BAND_FINE_SIZE,
  );
  runOverCells(
    pass,
    pipelines.returnVelocity,
    bindGroup(device, RETURN_VELOCITY_LAYOUT, {
      fine: block,
      carrier: work.carrier,
      velocityIn: carried,
      velocityOut: work.returned,
    }),
    BAND_FINE_SIZE,
  );
  runOverCells(
    pass,
    pipelines.correctVelocity,
    bindGroup(device, CORRECT_VELOCITY_LAYOUT, {
      ...moving,
      carriedFlow: carried,
      returnedFlow: work.returned,
      velocityOut: work.fixed,
    }),
    BAND_FINE_SIZE,
  );
  dispatchProjection(pass, baker, fine, work.fixed, FINE_CYCLES);
};
