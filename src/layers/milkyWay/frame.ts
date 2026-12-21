import type { FrameContentPlanner } from '../../@types/engine/frame/FrameContentPlanner';
import type { MilkyWayRuntime } from './@types/MilkyWayRuntime';
import type { FieldPlannerValue } from './field/host/@types/FieldPlannerValue';
import { reconcileMilkyWayCloud } from './cloud/utils/reconcileMilkyWayCloud';
import { milkyWayCamPosModel } from './cloud/render/milkyWayCamPosModel';
import { selectMilkyWayParts } from './state/milkyWay/selectors';
import { APP_FIELD_TARGET_IDS } from './field/data/appFieldTargetIds';
import { fieldDrawable } from './field/stages/utils/fieldDrawable';
import { planField } from './field/utils/planField';
import { syncField } from './field/stages/utils/syncField';

/**
 * the once-per-frame reconcile: while v1 is the renderer,
 * regenerate the cloud iff the live `starCount` disagrees with the buffers on
 * screen (see `reconcileMilkyWayCloud`), then sync the v2 field (allocate and
 * bake on its on edge, run its stage rows, free on its off edge) and plan its frame. The cloud
 * is not gated on `enabled` and reconciles before the passes, so re-enabling or switching v2 to
 * v1 regenerates at the current count before its first draw; under v2 nothing regenerates. The
 * field starts only once the disk is visible (`fade` > 0), since its ISM fluid rebuild is the
 * boot freeze on a phone at the home view; once built it stays, as rebuilding on every fly-in
 * would cost more. The value carries the one
 * `plan()` of the frame, at the anchor view's eye, so the compute and the
 * composite cannot disagree. The cloud regenerates
 * in a job that awaits its generation pipelines, and the field's ISM landing requests
 * its own frame; the field's compiles and noise bake and the cloud's compiles vote `loading`.
 */
export function milkyWayPlanner(
  runtime: MilkyWayRuntime,
): Extract<FrameContentPlanner<FieldPlannerValue, 'milkyWayDisk'>, { scope: 'once' }> {
  return {
    name: 'milky-way',
    scope: 'once',
    fade: 'milkyWayDisk',
    hasDistanceBand: true,
    plan: (_snapshot, views, state, fade) => {
      const settings = state.settings.milkyWay;
      const parts = selectMilkyWayParts(settings);
      if (parts.cloud) {
        reconcileMilkyWayCloud(runtime.cloudRenderer, runtime.cloud, settings.cloud.starCount);
      }
      const wanted = parts.field && (runtime.fieldState.active || fade > 0);
      const tuning = wanted ? runtime.fieldTuningFor(settings.field.dust) : null;
      const { pending } = syncField(
        runtime.field,
        runtime.fieldState,
        tuning,
        runtime.requestRender,
      );
      const input = runtime.fieldState.input;
      return {
        value:
          tuning === null || input === null || !fieldDrawable(runtime.field)
            ? null
            : {
                tuning,
                input: input.value,
                plan: planField(
                  runtime.fieldState,
                  tuning,
                  APP_FIELD_TARGET_IDS,
                  milkyWayCamPosModel(views[0]!.drawCamPos),
                ),
              },
        awake: false,
        settling: false,
        // Held while the field compiles or bakes, so capture waits for the field.
        loading: pending || runtime.cloud.inFlight,
      };
    },
  };
}
