import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';

/**
 * The LEVELS debug twins of the march: pipelines only, declared by the pass only while a field
 * shows levels, so the normal path compiles none of them. Draws through the field renderer's
 * resources.
 */
export type VolumeLevelsDef = RendererDef<
  { march0: RenderPipelineSpec; march1: RenderPipelineSpec; march2: RenderPipelineSpec },
  Record<never, never>
>;
