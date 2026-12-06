/**
 * interstellarDustGlowPass — the glow raymarch into the half-res `dust-glow` row, on NEAR0, which
 * `interstellarDustGlowUpsamplePass` adds into HDR. Not accumulated: one fixed jitter slice, as the
 * extinction march reads, so the dither holds still instead of crawling frame to frame.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { InterstellarDustFieldId } from '../../@types/InterstellarDustFieldId';
import type { InterstellarDustRuntime } from '../../@types/InterstellarDustRuntime';
import { createScalarVolumePass } from '../../../../services/engine/frame/passes/createScalarVolumePass';
import { DUST_MARCH_STEPS_BY_TIER } from '../../extinction/data/dustMarchStepsByTier';
import { deriveDustGlowLiveness } from '../present/deriveDustGlowLiveness';

export function interstellarDustGlowPass(
  runtime: InterstellarDustRuntime,
): ContentPass<'interstellarDust'> {
  return createScalarVolumePass<InterstellarDustFieldId, 'interstellarDust'>({
    name: 'interstellar-dust-glow',
    targetId: 'dust-glow',
    fade: 'interstellarDust',
    renderer: runtime.glow.renderer,
    liveness: (state, ctx, fade) => deriveDustGlowLiveness(runtime, state, ctx, fade),
    inputs: (state) => ({ jitterIndex: 0, steps: DUST_MARCH_STEPS_BY_TIER[state.tier], weight: 1 }),
  });
}
