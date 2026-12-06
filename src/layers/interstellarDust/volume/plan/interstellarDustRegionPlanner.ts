/**
 * interstellarDustRegionPlanner — the dust Layer's wiring of the core detail-region planner: the
 * region streams while the Layer is faded in and its pyramid committed, for both its readers.
 */
import { createDetailRegionPlanner } from '../../../../services/loading/volume/detailRegion/plan/createDetailRegionPlanner';
import type { InterstellarDustFieldId } from '../../@types/InterstellarDustFieldId';
import type { InterstellarDustRuntime } from '../../@types/InterstellarDustRuntime';
import { INTERSTELLAR_DUST_SOURCE_ROWS } from '../../sources/interstellarDustSourceRows';
import { DUST_REGION_BRICKS_BY_TIER } from '../data/dustRegionBricksByTier';
import { DUST_TARGET_SCALE } from '../data/dustTargetScale';
import { DUST_GLOW_TARGET_SCALE } from '../../glow/data/dustGlowTargetScale';

export function interstellarDustRegionPlanner(runtime: InterstellarDustRuntime) {
  return createDetailRegionPlanner<InterstellarDustFieldId, 'interstellarDust'>({
    name: 'interstellar-dust-region',
    fade: 'interstellarDust',
    rows: INTERSTELLAR_DUST_SOURCE_ROWS,
    host: () => runtime.regions,
    wants: (_id, _state, _snapshot, fade) => fade > 0 && runtime.volume.committed() !== null,
    // The finer reader's: the glow's pixels resolve bricks the coarser extinction row would not.
    targetScale: Math.min(DUST_TARGET_SCALE, DUST_GLOW_TARGET_SCALE),
    bricksByTier: DUST_REGION_BRICKS_BY_TIER,
  });
}
