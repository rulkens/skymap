import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { BAND_SIZE } from '../../data/bandBake.constants';
import { runOverCells } from '../../utils/runOverCells';
import { runOverPoints } from '../../utils/runOverPoints';
import { SEED_NEAREST_LAYOUT } from '../layouts/distance/seedNearestLayout';
import { FLOOD_NEAREST_LAYOUT } from '../layouts/distance/floodNearestLayout';
import { MEASURE_LINES_LAYOUT } from '../layouts/distance/measureLinesLayout';

/** A stage of the distance field, from the line points as they are. `seeds` must be clear. */
export const dispatchMeasureLines: DispatchFn<
  BandBakeDef,
  [run: BandBakeRun, held: 0 | 1, stage: number]
> = (pass, { device, pipelines }, run, held, stage) => {
  const { jumpGrids, stageGrids, work, output } = run;
  const points = run.points[held];
  const nearest = [work.nearestA, work.nearestB] as const;
  runOverPoints(
    pass,
    pipelines.seedNearest,
    bindGroup(device, SEED_NEAREST_LAYOUT, {
      grid: jumpGrids[0]!,
      points,
      attributes: output.lineAttributes,
      seeds: work.seeds,
    }),
    run.output.pointCount,
  );
  let flooded = work.seeds;
  jumpGrids.forEach((grid, index) => {
    const next = nearest[index % 2]!;
    runOverCells(
      pass,
      pipelines.floodNearest,
      bindGroup(device, FLOOD_NEAREST_LAYOUT, {
        grid,
        points,
        nearestIn: flooded,
        nearestOut: next,
      }),
      BAND_SIZE,
    );
    flooded = next;
  });
  runOverCells(
    pass,
    pipelines.measureLines,
    bindGroup(device, MEASURE_LINES_LAYOUT, {
      grid: stageGrids[stage]!,
      points,
      attributes: output.lineAttributes,
      nearestIn: flooded,
      fieldOut: output.field,
    }),
    BAND_SIZE,
  );
};
