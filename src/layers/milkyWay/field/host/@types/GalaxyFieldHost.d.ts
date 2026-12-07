/**
 * GalaxyFieldHost — the app's whole contract with the v2 field. Per frame,
 * in order: `setTuning`, `ensureFresh`, `plan`, then `encode` with that plan
 * in each view. What only the tool needs comes back beside it as
 * `GalaxyFieldHostDebug`.
 */
import type { FieldFramePlan } from '../../@types/FieldFramePlan';
import type { FieldHostTuning } from './FieldHostTuning';
import type { FieldPlanInput } from './FieldPlanInput';
import type { FieldPlanResult } from './FieldPlanResult';
import type { FieldTargetId } from '../../@types/FieldTargetId';
import type { FieldView } from '../../@types/FieldView';
import type { GalaxyFieldRenderTargets } from '../../@types/GalaxyFieldRenderTargets';

export type GalaxyFieldHost = {
  /** Step the ISM chain; a rebuild requests the readback that sets invMeanNorm. Once per frame, never per view. */
  ensureFresh(): void;
  /**
   * planFieldFrame over the renderer's packed segments, the host's `targetIds`
   * and the young tier's disc fade at the anchor view's eye, after advancing
   * the direction cache by one frame. Called once per frame, by the planner,
   * before any view's encoder exists: a frame that builds a cache step submits
   * it from here.
   */
  plan(input: FieldPlanInput): FieldPlanResult;
  encode(
    encoder: GPUCommandEncoder,
    plan: FieldFramePlan,
    camera: FieldView,
    exposure: number,
    targets: GalaxyFieldRenderTargets,
    timestampWrites?: (id: FieldTargetId) => GPURenderPassTimestampWrites | undefined,
  ): void;
  setTuning(tuning: FieldHostTuning): void;
  destroy(): void;
};
