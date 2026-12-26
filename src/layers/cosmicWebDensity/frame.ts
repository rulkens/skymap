import type { FrameContentPlanner } from '../../@types/engine/frame/FrameContentPlanner';
import type { CosmicWebDensityFieldId } from './@types/CosmicWebDensityFieldId';
import type { CosmicWebDensityRuntime } from './@types/CosmicWebDensityRuntime';
import type { VolumeAccumulationPlan } from '../../@types/rendering/VolumeAccumulationPlan';
import { ready } from '../../services/gpu/ready';
import { deriveCosmicWebDensityLiveness } from './densityCubes/present/deriveCosmicWebDensityLiveness';
import { volumeAccumulationKey } from '../../utils/volume/volumeAccumulationKey';
import { planVolumeAccumulation } from '../../utils/volume/planVolumeAccumulation';
import { DENSITY_SAMPLE_CAP_BY_TIER } from './densityCubes/data/densitySampleCapByTier';
import { DENSITY_MARCH_STEPS_BY_TIER } from './densityCubes/data/densityMarchStepsByTier';

/**
 * per view, this frame's step of the density running mean
 * (`planVolumeAccumulation`). It reads the liveness both density passes read, so it cannot
 * disagree with them about which fields are live; its `restart` clears the retained
 * `cosmic-web-density` target through the render line's `restartPlanner`.
 */
export function cosmicWebDensityAccumulationPlanner(
  runtime: CosmicWebDensityRuntime,
): Extract<FrameContentPlanner<VolumeAccumulationPlan, 'cosmicWebDensity'>, { scope: 'perView' }> {
  return {
    name: 'cosmic-web-density-accumulation',
    scope: 'perView',
    fade: 'cosmicWebDensity',
    plan: (view, state, prev, fade) => {
      const live = deriveCosmicWebDensityLiveness(runtime, state, view, fade);
      const ids = Object.keys(runtime.slots) as CosmicWebDensityFieldId[];
      // A pass skipped while its pipelines compile draws nothing, so the mean restarts when they
      // land. Asking starts the compile; only a field that draws LEVELS needs the twins.
      const levelsReady =
        live === null ||
        !ids.some((id) => live.settingsOf(id).enabled && live.settingsOf(id).showLevels) ||
        ready(runtime.renderer.device, runtime.levels) !== null;
      const pipelinesReady =
        live === null || (ready(runtime.renderer.device, runtime.renderer) !== null && levelsReady);
      const inputsKey =
        live === null
          ? null
          : volumeAccumulationKey(
              ids,
              live.settingsOf,
              live.fadeOpacityOf,
              (id) => runtime.slots[id].committed()?.loadedAtMs ?? null,
              live.regionOf,
              state.tier,
              pipelinesReady,
            );
      return planVolumeAccumulation(
        prev,
        view,
        state,
        inputsKey,
        DENSITY_SAMPLE_CAP_BY_TIER,
        DENSITY_MARCH_STEPS_BY_TIER,
      );
    },
  };
}
