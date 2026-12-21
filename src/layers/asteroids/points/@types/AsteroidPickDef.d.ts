import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The asteroid pick stamp: its own uniform and occluder buffers, so a pick never rewrites the frame's. */
export type AsteroidPickDef = RendererDef<
  { pick: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    /** Trail-occlusion block, written by `uploadTrailOcclusion` each draw so dots hide behind drawn trails. */
    occluders: UniformBufferSpec;
  }
>;
