/**
 * milkyWayFieldPass — the `milky-way-field` composite: the field's reduced-res
 * targets added into HDR, each dimmed by the dust's full column as v1's glow is
 * (spec R14), on top of the field's own in-shader dust: the owner accepts the
 * double count. v1 dust never draws with the field, so its slot after
 * `milky-way-upsample` is placement only. One hand-written pass rather than an
 * upsample row per target, because the planner's `plan.composites` varies by
 * frame. Shares the compute's gate, toggle included; no pick.
 */
import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { FrameContentPlanner } from '../../../../@types/engine/frame/FrameContentPlanner';
import type { MilkyWayRuntime } from '../../@types/MilkyWayRuntime';
import type { FieldPlannerValue } from '../host/@types/FieldPlannerValue';
import { encodeFieldComposites } from '../host/render/encodeFieldComposites';
import { milkyWayFieldAlpha } from '../present/milkyWayFieldAlpha';
import { fieldRenderTargetsOf } from '../utils/fieldRenderTargetsOf';

export function milkyWayFieldPass(
  runtime: MilkyWayRuntime,
  planner: FrameContentPlanner<FieldPlannerValue>,
): ContentPass<'milkyWayDisk'> {
  return {
    name: 'milky-way-field',
    fade: 'milkyWayDisk',
    enabled: (state, ctx, _view, fade) =>
      milkyWayFieldAlpha(runtime, planner, state, ctx, fade) !== null,
    draw(pass, view, ctx, state) {
      // Non-null: `enabled` declines a null value.
      const { plan } = ctx.snapshot.plans.get(planner, ctx)!;
      const extinction = runtime.extinction.bindGroupFor(view, state.settings.extinction.rv);
      encodeFieldComposites(
        pass,
        { draw: (encoder, source) => runtime.extinctedUpsample.draw(encoder, source, extinction) },
        plan,
        fieldRenderTargetsOf(ctx.snapshot.renderTargets),
      );
    },
  };
}
