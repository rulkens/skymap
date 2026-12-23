import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { FrameContentPlanner } from '../../../../@types/engine/frame/FrameContentPlanner';
import type { MilkyWayRuntime } from '../../@types/MilkyWayRuntime';
import type { FieldPlannerValue } from '../host/@types/FieldPlannerValue';
import { passDef } from '../../../../services/engine/frame/passDef';
import { extinctionBindGroup } from '../../../../services/gpu/renderers/extinction/utils/extinctionBindGroup';
import { encodeFieldComposites } from '../host/render/encodeFieldComposites';
import { milkyWayFieldAlpha } from '../present/milkyWayFieldAlpha';
import { fieldRenderTargetsOf } from '../utils/fieldRenderTargetsOf';
import { fieldRenderersFor } from '../utils/fieldRenderersFor';
import { EXTINCTION_TARGET_ID } from '../../../../data/rendering/extinctionTarget.constants';

/**
 * the `milky-way-field` composite: the field's reduced-res targets added into HDR, each dimmed by
 * the dust's full column as v1's glow is (spec R14). v1 dust never draws with the field, whose own
 * dust is in-shader, so its slot after `milky-way-upsample` is placement only. One
 * hand-written pass rather than an
 * upsample row per target, because the planner's `plan.composites` varies by
 * frame. Shares the compute's gate, toggle included; no pick.
 */
export function milkyWayFieldPass(
  runtime: MilkyWayRuntime,
  planner: FrameContentPlanner<FieldPlannerValue>,
): ContentPass<'milkyWayDisk'> {
  return passDef({
    name: 'milky-way-field',
    samples: [EXTINCTION_TARGET_ID],
    fade: 'milkyWayDisk',
    enabled: ({ ctx, state, fade }) =>
      milkyWayFieldAlpha(runtime, planner, state, ctx, fade) !== null,
    // With the compute's own set, so the composite never adds targets the compute has yet to write.
    drawRenderers: (state) => ({
      extinctedUpsample: runtime.extinctedUpsample,
      extinction: runtime.extinction,
      ...fieldRenderersFor(runtime, state),
    }),
    draw({ pass, ctx, state, renderers: { extinctedUpsample, extinction }, sampled }) {
      // Non-null: `enabled` declines a null value.
      const { plan } = ctx.snapshot.plans.get(planner, ctx)!;
      encodeFieldComposites(
        pass,
        extinctedUpsample,
        extinctionBindGroup(extinction, sampled[EXTINCTION_TARGET_ID], state.settings.extinction),
        plan,
        fieldRenderTargetsOf(ctx.snapshot.renderTargets),
      );
    },
  });
}
