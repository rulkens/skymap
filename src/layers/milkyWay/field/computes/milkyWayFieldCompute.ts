/**
 * milkyWayFieldCompute — the `mw-field` row: every field pass the planner's
 * plan names, into the `mw-field-*` targets, in EVERY view (dome faces and VR
 * eyes included). Safe with one set of header UBOs because each view is its
 * own submit, the ordering `aerial-perspective` relies on. The passes clear
 * their own targets, which `touched` never sees.
 */
import type { ContentCompute } from '../../../../@types/engine/frame/ContentCompute';
import { defineContentCompute } from '../../../../services/engine/frame/defineContentCompute';
import type { FrameContentPlanner } from '../../../../@types/engine/frame/FrameContentPlanner';
import type { MilkyWayRuntime } from '../../@types/MilkyWayRuntime';
import type { FieldPlannerValue } from '../host/@types/FieldPlannerValue';
import { milkyWayFieldAlpha } from '../present/milkyWayFieldAlpha';
import { deriveFieldView } from '../utils/deriveFieldView';
import { fieldRenderTargetsOf } from '../utils/fieldRenderTargetsOf';
import { spanTimestampWrites } from '../utils/spanTimestampWrites';
import { milkyWayInverseModelCached } from '../../cloud/render/milkyWayInverseModelCached';
import { MILKY_WAY_FIELD_COMPUTE_NAME } from '../data/milkyWayFieldComputeName';
import { fieldRenderersFor } from '../utils/fieldRenderersFor';
import { encodeField } from '../utils/encodeField';

export function milkyWayFieldCompute(
  runtime: MilkyWayRuntime,
  planner: FrameContentPlanner<FieldPlannerValue>,
): ContentCompute<'milkyWayDisk'> {
  return defineContentCompute({
    name: MILKY_WAY_FIELD_COMPUTE_NAME,
    scope: 'perView',
    fade: 'milkyWayDisk',
    // Declared only while the field part is on, so a field that is off compiles nothing; the
    // executor waits (and the frame votes loading) until both are compiled.
    encodeRenderers: (state) => fieldRenderersFor(runtime, state),
    encode(encoder, ctx, state, claim, renderers, fade) {
      const alpha = milkyWayFieldAlpha(runtime, planner, state, ctx, fade);
      if (alpha === null) return;
      // Non-null: the gate above declines a null value.
      const { tuning, plan } = ctx.snapshot.plans.get(planner, ctx)!;
      encodeField(encoder, runtime.field, runtime.fieldState, renderers, {
        tuning,
        plan,
        camera: deriveFieldView(ctx, milkyWayInverseModelCached()),
        exposure: state.settings.milkyWay.field.exposure,
        fade: alpha,
        targets: fieldRenderTargetsOf(ctx.snapshot.renderTargets),
        timestampWrites: spanTimestampWrites(claim, plan),
      });
    },
  });
}
