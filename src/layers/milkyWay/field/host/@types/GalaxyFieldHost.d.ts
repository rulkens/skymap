/**
 * GalaxyFieldHost — the app's whole contract with the v2 field. Per frame,
 * in order: `setTuning`, `ensureFresh`, `plan`, then `encode` with that plan
 * in each view. What only the tool needs comes back beside it as
 * `GalaxyFieldHostDebug`.
 */
import type { PipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/PipelineSpec';
import type { FieldFramePlan } from '../../@types/FieldFramePlan';
import type { FieldHostTuning } from './FieldHostTuning';
import type { FieldTargetId } from '../../@types/FieldTargetId';
import type { FieldView } from '../../@types/FieldView';
import type { GalaxyFieldRenderTargets } from '../../@types/GalaxyFieldRenderTargets';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';

export type GalaxyFieldHost = {
  /** Step the ISM chain; a rebuild requests the readback that sets invMeanNorm. Once per frame, never per view. */
  ensureFresh(): void;
  /**
   * planFieldFrame over the renderer's packed segments, the host's `targetIds` and the young
   * tier's disc fade at `eye` (galaxy frame; the frame's anchor view serves every view). Called
   * once per frame, by the planner.
   */
  plan(eye: Readonly<Vec3>): FieldFramePlan;
  /** `fade` is the caller's visibility alpha: it scales the picture, so the cut floor follows it; `exposure` is the user's knob alone. */
  encode(
    encoder: GPUCommandEncoder,
    plan: FieldFramePlan,
    camera: FieldView,
    exposure: number,
    fade: number,
    targets: GalaxyFieldRenderTargets,
    timestampWrites?: (id: FieldTargetId) => GPURenderPassTimestampWrites | undefined,
  ): void;
  setTuning(tuning: FieldHostTuning): void;
  /** Every pipeline `encode` fetches; the frame row declares them so the executor waits for the compile. */
  readonly pipelineSpecs: readonly PipelineSpec[];
  destroy(): void;
};
