import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { BAND_FINE_SIZE, SEED_CYCLES } from '../../data/bandBake.constants';
import { runOverCells } from '../../utils/runOverCells';
import { SEED_SHEAR_LAYOUT } from '../layouts/fineFluid/seedShearLayout';
import { dispatchProjection } from './dispatchProjection';

/** The fine fluid's velocity before it runs: a shear layer along every line in the strokes. */
export const dispatchShearSeed: DispatchFn<BandBakeDef, [run: BandBakeRun]> = (
  pass,
  baker,
  run,
) => {
  const { device, pipelines, resources } = baker;
  const { fine, work, output } = run;
  runOverCells(
    pass,
    pipelines.seedShear,
    bindGroup(device, SEED_SHEAR_LAYOUT, {
      fine: resources.fineLeading,
      strokes: work.strokes,
      bandField: output.field,
      tileSampler: resources.tileSampler,
      velocityOut: fine.velocity[1],
    }),
    BAND_FINE_SIZE,
  );
  dispatchProjection(pass, baker, fine, fine.velocity[1], SEED_CYCLES);
};
