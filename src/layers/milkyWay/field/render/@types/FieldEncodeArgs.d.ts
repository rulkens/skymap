import type { FieldFramePlan } from '../../@types/FieldFramePlan';
import type { FieldTargetId } from '../../@types/FieldTargetId';
import type { FieldView } from '../../@types/FieldView';
import type { GalaxyFieldRenderTargets } from '../../@types/GalaxyFieldRenderTargets';
import type { FieldHostTuning } from '../../host/@types/FieldHostTuning';

/** One view's field encode: the planner's tuning and plan, that view's camera and targets, and the alpha and exposure it is drawn at. */
export type FieldEncodeArgs = {
  readonly tuning: FieldHostTuning;
  readonly plan: FieldFramePlan;
  readonly camera: FieldView;
  /** The user's exposure knob alone. */
  readonly exposure: number;
  /** The caller's visibility alpha: it scales the picture, so the cut floor follows it. */
  readonly fade: number;
  readonly targets: GalaxyFieldRenderTargets;
  readonly timestampWrites?: (id: FieldTargetId) => GPURenderPassTimestampWrites | undefined;
};
