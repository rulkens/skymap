/**
 * interstellarDustGlowAccumulationPlanner — per view, this frame's step of the volume's running mean
 * (`planVolumeAccumulation`). It reads the liveness both volume passes read, so it cannot disagree
 * with them; its `restart` clears the retained `dust-glow` target through the render line's
 * `restartPlanner`. The view leads the key, so a glow/density switch restarts it. The extinction
 * march stays one fixed slice: stars read its τ every frame.
 */

import type { FrameContentPlanner } from '../../@types/engine/frame/FrameContentPlanner';
import type { VolumeAccumulationPlan } from '../../@types/rendering/VolumeAccumulationPlan';
import type { InterstellarDustRuntime } from './@types/InterstellarDustRuntime';
import { planVolumeAccumulation } from '../../utils/volume/planVolumeAccumulation';
import { volumeAccumulationKey } from '../../utils/volume/volumeAccumulationKey';
import { deriveDustGlowLiveness } from './glow/present/deriveDustGlowLiveness';
import { DUST_GLOW_SAMPLE_CAP_BY_TIER } from './glow/data/dustGlowSampleCapByTier';
import { DUST_MARCH_STEPS_BY_TIER } from './extinction/data/dustMarchStepsByTier';
import { EDENHOFER_DUST_ENTRY } from './sources/edenhofer-dust';

export function interstellarDustGlowAccumulationPlanner(
  runtime: InterstellarDustRuntime,
): Extract<FrameContentPlanner<VolumeAccumulationPlan, 'interstellarDust'>, { scope: 'perView' }> {
  return {
    name: 'interstellar-dust-glow-accumulation',
    scope: 'perView',
    fade: 'interstellarDust',
    plan: (view, state, prev, fade) => {
      const live = deriveDustGlowLiveness(runtime, state, view, fade);
      const inputsKey =
        live === null
          ? null
          : state.settings.interstellarDust.view +
            volumeAccumulationKey(
              [EDENHOFER_DUST_ENTRY.id],
              live.settingsOf,
              live.fadeOpacityOf,
              () => runtime.volume.committed()?.loadedAtMs ?? null,
              live.regionOf,
              state.tier,
            );
      return planVolumeAccumulation(
        prev,
        view,
        state,
        inputsKey,
        DUST_GLOW_SAMPLE_CAP_BY_TIER,
        DUST_MARCH_STEPS_BY_TIER,
      );
    },
  };
}
