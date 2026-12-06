/**
 * cosmicWebDensityRegionPlanner — the density family's wiring of the core detail-region planner:
 * which fields want a region (pyramid storage, visible, lit, committed) and at what scale and K.
 */
import { createDetailRegionPlanner } from '../../../../services/loading/volume/detailRegion/plan/createDetailRegionPlanner';
import type { CosmicWebDensityFieldId } from '../../@types/CosmicWebDensityFieldId';
import type { CosmicWebDensityRuntime } from '../../@types/CosmicWebDensityRuntime';
import { COSMIC_WEB_DENSITY_SOURCE_ROWS } from '../../sources/cosmicWebDensitySourceRows';
import { COSMIC_WEB_DENSITY_TARGET_SCALE } from '../data/cosmicWebDensityTargetScale';
import { DENSITY_REGION_BRICKS_BY_TIER } from '../data/densityRegionBricksByTier';
import { densityFadeOpacityOf } from '../present/densityFadeOpacityOf';
import { clampVolumeIntensity } from '../utils/clampVolumeIntensity';

export function cosmicWebDensityRegionPlanner(runtime: CosmicWebDensityRuntime) {
  return createDetailRegionPlanner<CosmicWebDensityFieldId, 'cosmicWebDensity'>({
    name: 'cosmic-web-density-region',
    fade: 'cosmicWebDensity',
    rows: COSMIC_WEB_DENSITY_SOURCE_ROWS,
    host: () => runtime.regions,
    wants: (id, state, snapshot, fade) =>
      COSMIC_WEB_DENSITY_SOURCE_ROWS.find((row) => row.id === id)!.storage === 'pyramid' &&
      densityFadeOpacityOf(snapshot, fade)(id) > 0 &&
      clampVolumeIntensity(state.settings.cosmicWebDensity.items[id].intensity) > 0 &&
      runtime.slots[id].committed() !== null,
    targetScale: COSMIC_WEB_DENSITY_TARGET_SCALE,
    bricksByTier: DENSITY_REGION_BRICKS_BY_TIER,
  });
}
