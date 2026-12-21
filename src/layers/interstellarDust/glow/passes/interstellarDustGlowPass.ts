import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { FrameContentPlanner } from '../../../../@types/engine/frame/FrameContentPlanner';
import type { VolumeAccumulationPlan } from '../../../../@types/rendering/VolumeAccumulationPlan';
import type { InterstellarDustFieldId } from '../../@types/InterstellarDustFieldId';
import type { InterstellarDustRuntime } from '../../@types/InterstellarDustRuntime';
import { createScalarVolumePass } from '../../../../services/engine/frame/passes/createScalarVolumePass';
import { deriveDustGlowLiveness } from '../present/deriveDustGlowLiveness';

/**
 * the glow raymarch into the retained half-res `dust-glow` row, on NEAR0,
 * which `interstellarDustGlowUpsamplePass` adds into HDR. It draws the accumulation plan's sample
 * and gates on its `draw`, so at the cap it stops while the upsample keeps the converged mean.
 */
export function interstellarDustGlowPass(
  runtime: InterstellarDustRuntime,
  planner: FrameContentPlanner<VolumeAccumulationPlan>,
): ContentPass<'interstellarDust'> {
  return createScalarVolumePass<InterstellarDustFieldId, 'interstellarDust'>({
    name: 'interstellar-dust-glow',
    targetId: 'dust-glow',
    fade: 'interstellarDust',
    renderer: runtime.renderer,
    levels: runtime.levels,
    liveness: (state, ctx, fade) =>
      ctx.snapshot.plans.get(planner, ctx).draw
        ? deriveDustGlowLiveness(runtime, state, ctx, fade)
        : null,
    // The dust has no LEVELS control: `deriveDustGlowLiveness` forces `showLevels` off.
    levelsWanted: () => false,
    inputs: (_state, ctx) => ctx.snapshot.plans.get(planner, ctx).inputs,
  });
}
