/**
 * milkyWayPlanner — the once-per-frame reconcile: while v1 is the renderer,
 * regenerate the cloud iff the live `starCount` disagrees with the buffers on
 * screen (see `reconcileMilkyWayCloud`), then sync the v2 field's host and
 * plan its frame. Not gated on `enabled`, and it runs before the passes, so
 * re-enabling or switching v2 to v1 regenerates at the current count before
 * the cloud's first draw; under v2 nothing regenerates. The value carries the one
 * `plan()` of the frame, at the anchor view's eye, so the compute and the
 * composite cannot disagree. The cloud regenerates
 * in a job that awaits its generation pipelines, and the field's ISM landing requests
 * its own frame; the field host's async build and the cloud's compiles vote `loading`.
 */

import type { FrameContentPlanner } from '../../@types/engine/frame/FrameContentPlanner';
import type { MilkyWayRuntime } from './@types/MilkyWayRuntime';
import type { FieldPlannerValue } from './field/host/@types/FieldPlannerValue';
import { reconcileMilkyWayCloud } from './cloud/utils/reconcileMilkyWayCloud';
import { milkyWayCamPosModel } from './cloud/render/milkyWayCamPosModel';
import { selectMilkyWayParts } from './state/milkyWay/selectors';

export function milkyWayPlanner(
  runtime: MilkyWayRuntime,
): Extract<FrameContentPlanner<FieldPlannerValue>, { scope: 'once' }> {
  return {
    name: 'milky-way',
    scope: 'once',
    plan: (_snapshot, views, state) => {
      const settings = state.settings.milkyWay;
      const parts = selectMilkyWayParts(settings);
      if (parts.cloud) {
        reconcileMilkyWayCloud(runtime.cloudRenderer, runtime.cloud, settings.cloud.starCount);
      }
      const host = runtime.fieldHost.sync(parts.field, settings.field.dust);
      return {
        value:
          host === null
            ? null
            : { host, plan: host.plan(milkyWayCamPosModel(views[0]!.drawCamPos)) },
        awake: false,
        settling: false,
        // Held while the field host compiles, so capture waits for the field.
        loading: runtime.fieldHost.pending || runtime.cloud.inFlight,
      };
    },
  };
}
