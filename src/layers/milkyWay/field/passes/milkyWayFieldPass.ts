/**
 * milkyWayFieldPass — the `milky-way-field` composite: the field's reduced-res
 * targets added into HDR. v1 dust never draws with the field, whose own dust
 * is in-shader, so its slot after `milky-way-upsample` is placement only. One
 * hand-written pass rather than an
 * upsample row per target, because the planner's `plan.composites` varies by
 * frame. Shares the compute's gate, toggle included; no pick.
 */
import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { FrameContentPlanner } from '../../../../@types/engine/frame/FrameContentPlanner';
import type { MilkyWayRuntime } from '../../@types/MilkyWayRuntime';
import type { FieldPlannerValue } from '../host/@types/FieldPlannerValue';
import { defineContentPass } from '../../../../services/engine/frame/defineContentPass';
import { encodeFieldComposites } from '../host/render/encodeFieldComposites';
import { milkyWayFieldAlpha } from '../present/milkyWayFieldAlpha';
import { fieldRenderTargetsOf } from '../utils/fieldRenderTargetsOf';
import { fieldRenderersFor } from '../utils/fieldRenderersFor';

export function milkyWayFieldPass(
  runtime: MilkyWayRuntime,
  planner: FrameContentPlanner<FieldPlannerValue>,
): ContentPass<'milkyWayDisk'> {
  return defineContentPass({
    name: 'milky-way-field',
    fade: 'milkyWayDisk',
    enabled: (state, ctx, _view, fade) =>
      milkyWayFieldAlpha(runtime, planner, state, ctx, fade) !== null,
    // With the compute's own set, so the composite never adds targets the compute has yet to write.
    drawRenderers: (state) => ({
      additiveUpsample: runtime.additiveUpsample,
      ...fieldRenderersFor(runtime, state),
    }),
    draw(pass, _view, ctx, _state, { additiveUpsample }) {
      // Non-null: `enabled` declines a null value.
      const { plan } = ctx.snapshot.plans.get(planner, ctx)!;
      encodeFieldComposites(
        pass,
        additiveUpsample,
        plan,
        fieldRenderTargetsOf(ctx.snapshot.renderTargets),
      );
    },
  });
}
