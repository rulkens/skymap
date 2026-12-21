/** Shared by the `place:dust` stage and the debug readback — one input shape, one place that assembles it. */

import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import type { GalaxyDescription } from '../../../../../@types/galaxy/GalaxyDescription';
import type { FieldStageContext } from '../../stages/@types/FieldStageContext';
import { ISM_MAP_RINGS } from '../../ismMap/data/ismMapRings';
import type { PlaceDustBudget } from '../@types/PlaceDustBudget';
import type { PlaceDustDispatchInput } from '../@types/PlaceDustDispatchInput';
import { ismMapGridRadiusOrDefault } from '../../ismMap/utils/ismMapGridRadiusOrDefault';
import { ismTexture } from '../../ismMap/resident/utils/ismTexture';
import { ISM_MAP_AZ } from '../../ismMap/data/ismMapAz';

export function buildDustDispatchInput(
  ctx: FieldStageContext,
  geo: GalaxyDescription,
  budget: PlaceDustBudget,
  /**
   * Debug-only, and absent it follows the live
   * `fieldTuning.ismMap.generator` — the production `place:dust` dispatch
   * passes nothing. `probeGpuErrors.ts` passes `false` to reach
   * placeDust.wesl's mode-1 (smoothDisc) branch, which nothing else in the
   * repo executes. Flipping the tuning to a non-fluid generator instead
   * would rerun the generator, both CDF scans and the placement, leaving two
   * readbacks either side of it over different maps and budgets — and hits
   * `docs/backlog/2026-08-12-ism-generator-none-copy-dst-crash.md`.
   */
  forceGeneratorIsFluid?: boolean,
): PlaceDustDispatchInput {
  const grid = ismMapGridRadiusOrDefault(geo);
  return {
    seed: ctx.input.seed,
    budget,
    dustOffset: ctx.model.fieldPack.get(ctx.input).counts.emission,
    generatorIsFluid: forceGeneratorIsFluid ?? ctx.input.fieldTuning.ismMap.generator === 'fluid',
    grid: { rings: ISM_MAP_RINGS, az: ISM_MAP_AZ, rMin: grid.rMin, rMax: grid.rMax },
    warp: {
      warpStrength: geo.warpStrength,
      warpTwist: geo.warpTwist,
      warpStartRadius: geo.warpStartRadius,
      outerRadius: geo.outerRadius,
    },
    ringMeansBuffer: ctx.ism.resources.ringMeans,
    ismMapTexture: ismTexture(ctx.ism, 'map'),
    orientationTexture: ismTexture(ctx.ism, 'orientation'),
    fieldCompsBuffer: ensureBufferBytes(ctx.device, ctx.field.resources.fieldComps, 0),
  };
}
