/**
 * milkyWayPlanner — the once-per-frame reconcile: regenerate the cloud iff
 * the live `starCount` setting disagrees with the buffers on screen (see
 * `MilkyWayCloud.reconcile`), then sync the v2 field's host and plan its
 * frame. UNCONDITIONAL — not gated on `enabled` — so re-enabling after a tier
 * change never draws a stale cloud for one frame. The value carries the one
 * `plan()` of the frame, over every view, so the compute and the composite
 * cannot disagree. The direction cache builds one step per frame, so the
 * votes keep frames coming until it serves; a field no view draws plans
 * direct, which also frees the cubes.
 */

import type { FrameContentPlanner } from '../../@types/engine/frame/FrameContentPlanner';
import type { MilkyWayRuntime } from './@types/MilkyWayRuntime';
import type { FieldPlannerValue } from './field/host/@types/FieldPlannerValue';
import { deriveMilkyWayCloudAlpha } from './cloud/present/deriveMilkyWayCloudAlpha';
import { milkyWayInverseModelCached } from './cloud/render/milkyWayInverseModelCached';
import { deriveFieldView } from './field/utils/deriveFieldView';
import { fieldRenderTargetsOf } from './field/utils/fieldRenderTargetsOf';
import { selectMilkyWayParts } from './state/milkyWay/selectors';

export function milkyWayPlanner(
  runtime: MilkyWayRuntime,
): Extract<FrameContentPlanner<FieldPlannerValue, 'milkyWayDisk'>, { scope: 'once' }> {
  return {
    name: 'milky-way',
    scope: 'once',
    fade: 'milkyWayDisk',
    hasDistanceBand: true,
    plan: (snapshot, views, state, fade) => {
      const settings = state.settings.milkyWay;
      runtime.cloud.reconcile(settings.cloud.starCount);
      const host = runtime.fieldHost.sync(selectMilkyWayParts(settings).field, settings.field.dust);
      if (host === null) return { value: null, awake: false, settling: false, loading: false };
      const fieldViews = views.map((view) => deriveFieldView(view, milkyWayInverseModelCached()));
      // The compute's own gate and exposure: a view it skips (null) resamples
      // nothing, and the brightest view sizes the faces' cut.
      const alpha = Math.max(
        0,
        ...views.map((view) => deriveMilkyWayCloudAlpha(view, fade, runtime.pickCode) ?? 0),
      );
      const { plan, cacheWake } = host.plan(
        settings.field.cache && alpha > 0
          ? {
              direct: false,
              views: fieldViews,
              targets: fieldRenderTargetsOf(snapshot.renderTargets),
              exposure: settings.field.exposure * alpha,
            }
          : { direct: true, views: fieldViews },
      );
      return {
        value: { host, plan },
        awake: cacheWake !== 'none',
        settling: false,
        // Not while the eye moves: a served frame is this view's last picture,
        // but a moving one (auto-rotate) has none to wait for.
        loading: cacheWake === 'converging',
      };
    },
  };
}
