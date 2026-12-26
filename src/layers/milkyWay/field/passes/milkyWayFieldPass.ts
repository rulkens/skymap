import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { FrameContentPlanner } from '../../../../@types/engine/frame/FrameContentPlanner';
import type { MilkyWayRuntime } from '../../@types/MilkyWayRuntime';
import type { FieldPlannerValue } from '../host/@types/FieldPlannerValue';
import { passDef } from '../../../../services/engine/frame/passDef';
import { extinctionInputOf } from '../../../../utils/rendering/extinctionInputOf';
import { drawUpsample } from '../../../../services/gpu/renderers/upsample/render/draw/drawUpsample';
import { drawExtinctedUpsample } from '../../../../services/gpu/renderers/upsample/render/draw/drawExtinctedUpsample';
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
      extinctedUpsample: runtime.extinctedUpsampleRenderer,
      upsample: runtime.upsampleRenderer,
      ...fieldRenderersFor(runtime, state),
    }),
    draw({ pass, ctx, state, renderers: { extinctedUpsample, upsample }, sampled }) {
      // Non-null: `enabled` declines a null value.
      const { plan } = ctx.snapshot.plans.get(planner, ctx)!;
      const extinction = extinctionInputOf(
        sampled[EXTINCTION_TARGET_ID],
        state.settings.extinction,
      );
      encodeFieldComposites(plan, fieldRenderTargetsOf(ctx.snapshot.renderTargets), (view) => {
        if (extinction === null) drawUpsample(pass, upsample, view);
        else drawExtinctedUpsample(pass, extinctedUpsample, view, extinction);
      });
    },
  });
}
