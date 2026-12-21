import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { HiiTier } from '../../starFormation/@types/HiiTier';
import type { FieldBindGroups } from './FieldBindGroups';
import type { FieldBindGroupResources } from './FieldBindGroupResources';

export type FieldPipelines = {
  readonly fieldSplatSpec: RenderPipelineSpec;
  readonly hiiYoungSpec: RenderPipelineSpec;
  readonly hiiErosionSpec: RenderPipelineSpec;
  readonly hiiExtrasSpec: RenderPipelineSpec;
  readonly dustMapSpec: RenderPipelineSpec;
  readonly dustTransmitSpec: RenderPipelineSpec;
  readonly dustPresentSpec: RenderPipelineSpec;
  /** Every spec above: what the host declares for a frame's encode. */
  readonly specs: readonly RenderPipelineSpec[];
  /** Which spec draws a given HII tier: the young stars, or the erosion shared by shells and dig. */
  hiiTierSpec(kind: HiiTier): RenderPipelineSpec;

  /**
   * Rebuild every bind group whose declared inputs' IDENTITY moved since the
   * last call; return the full set. Idempotent and cheap — called at the top
   * of every `encode`.
   */
  sync(resources: FieldBindGroupResources): FieldBindGroups;
};
