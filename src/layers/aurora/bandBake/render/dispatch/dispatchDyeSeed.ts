import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { BAND_FINE_SIZE } from '../../data/bandBake.constants';
import { runOverCells } from '../../utils/runOverCells';
import { SEED_DYE_LAYOUT } from '../layouts/fineFluid/seedDyeLayout';

/** The fine fluid's dye before it runs, from the strokes. */
export const dispatchDyeSeed: DispatchFn<BandBakeDef, [run: BandBakeRun]> = (
  pass,
  { device, pipelines, resources },
  { work, dyes },
) => {
  runOverCells(
    pass,
    pipelines.seedDye,
    bindGroup(device, SEED_DYE_LAYOUT, {
      fine: resources.fineLeading,
      strokes: work.strokes,
      dyeOut: dyes[0],
    }),
    BAND_FINE_SIZE,
  );
};
