import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { BAND_FINE_SIZE } from '../../data/bandBake.constants';
import { runOverCells } from '../../utils/runOverCells';
import { SEED_REACH_LAYOUT } from '../layouts/dyeReach/seedReachLayout';
import { FLOOD_REACH_LAYOUT } from '../layouts/dyeReach/floodReachLayout';
import { WRITE_STAGE_LAYOUT } from '../layouts/dyeReach/writeStageLayout';

/** A stage of the footprint. Every stage must be kept first: a stage's distance looks at its
 * neighbours' dye too. */
export const dispatchDyeReach: DispatchFn<BandBakeDef, [run: BandBakeRun, stage: number]> = (
  pass,
  { device, pipelines, resources },
  run,
  stage,
) => {
  const { floods, work, output } = run;
  const reached = [work.reachedA, work.reachedB] as const;
  const kept = run.kept[stage]!;
  runOverCells(
    pass,
    pipelines.seedReach,
    bindGroup(device, SEED_REACH_LAYOUT, {
      reach: resources.reach,
      kept,
      snapshots: work.snapshots,
      nearestOut: reached[0],
    }),
    BAND_FINE_SIZE,
  );
  floods.forEach((flood, index) => {
    runOverCells(
      pass,
      pipelines.floodReach,
      bindGroup(device, FLOOD_REACH_LAYOUT, {
        reach: resources.reach,
        flood,
        nearestIn: reached[index % 2]!,
        nearestOut: reached[(index + 1) % 2]!,
      }),
      BAND_FINE_SIZE,
    );
  });
  runOverCells(
    pass,
    pipelines.writeStage,
    bindGroup(device, WRITE_STAGE_LAYOUT, {
      reach: resources.reach,
      kept,
      snapshots: work.snapshots,
      nearestIn: reached[floods.length % 2]!,
      footprint: output.footprint,
    }),
    BAND_FINE_SIZE,
  );
};
