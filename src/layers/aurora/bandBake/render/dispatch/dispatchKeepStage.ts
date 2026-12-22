import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { BAND_FINE_SIZE } from '../../data/bandBake.constants';
import { runOverCells } from '../../utils/runOverCells';
import { KEEP_STAGE_LAYOUT } from '../layouts/fineFluid/keepStageLayout';

/** Keeps a stage's dye and vorticity for the footprint. */
export const dispatchKeepStage: DispatchFn<
  BandBakeDef,
  [run: BandBakeRun, held: 0 | 1, stage: number]
> = (pass, { device, pipelines, resources }, run, held, stage) => {
  const { fine, work, dyes, kept } = run;
  runOverCells(
    pass,
    pipelines.keepStage,
    bindGroup(device, KEEP_STAGE_LAYOUT, {
      fine: resources.fineRiding,
      carrier: work.carrier,
      velocityIn: fine.velocity[0],
      dyeIn: dyes[held],
      snapshots: work.snapshots,
      kept: kept[stage]!,
    }),
    BAND_FINE_SIZE,
  );
};
