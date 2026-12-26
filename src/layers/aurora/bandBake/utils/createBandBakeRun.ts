import type { Resourced } from '../../../../@types/rendering/Resourced';
import { resourcesFor } from '../../../../services/gpu/resources/resourcesFor';
import type { AuroraBand } from '../../band/@types/AuroraBand';
import type { BandSeed } from '../../band/@types/BandSeed';
import { BAND_DYE_REACH_TEXELS, BAND_FRAMES } from '../../band/data/auroraBand.constants';
import type { BandBakeDef } from '../@types/BandBakeDef';
import type { BandBakeRun } from '../@types/BandBakeRun';
import { BAND_FINE_SIZE, BAND_REACH_CELLS, BAND_SIZE } from '../data/bandBake.constants';
import { bandGridOf } from './bandGridOf';
import { floodJumps } from './floodJumps';

/** Makes one bake's scratch; `releaseBandBakeScratch` frees it. */
export function createBandBakeRun(
  baker: Resourced<BandBakeDef>,
  seed: BandSeed,
  output: AuroraBand,
): BandBakeRun {
  const { device, resources } = baker;
  const work = resourcesFor(device, resources.work, 'bake', { points: seed.points });
  const stages = Array.from({ length: BAND_FRAMES }, (_, stage) =>
    resourcesFor(device, resources.stages, String(stage)),
  );
  return {
    stepsPerStage: seed.fluidSteps,
    bandStepsPerStage: seed.stepsPerStage,
    work,
    points: [work.pointsA, work.pointsB],
    dyes: [work.dyeA, work.dyeB],
    band: bandGridOf(baker, 'band', BAND_SIZE, resources.bandFlow, [
      work.bandVelocityA,
      work.bandVelocityB,
    ]),
    fine: bandGridOf(baker, 'fine', BAND_FINE_SIZE, resources.fineFlow, [
      work.fineVelocityA,
      work.fineVelocityB,
    ]),
    jumpGrids: floodJumps(BAND_REACH_CELLS).map(
      (_, index) => resourcesFor(device, resources.jumps, String(index)).grid,
    ),
    stageGrids: stages.map((stage) => stage.grid),
    kept: stages.map((stage) => stage.kept),
    floods: floodJumps(BAND_DYE_REACH_TEXELS).map(
      (_, index) => resourcesFor(device, resources.floods, String(index)).flood,
    ),
    output,
  };
}
