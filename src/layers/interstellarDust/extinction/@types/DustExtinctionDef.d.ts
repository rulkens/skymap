import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { SamplerSpec } from '../../../../@types/rendering/resources/SamplerSpec';
import type { TextureSpec } from '../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The extinction march into the `extinction` row. `region0/1/2` are the REGION variants (base only,
 * steady, fading). The pyramid, its occupancy texture, the jitter mask and the region texture are
 * the caller's; this holds what the march adds. The region placeholder is bound whenever no region
 * is drawn: the layout is shared, so group 2 must be set.
 */
export type DustExtinctionDef = RendererDef<
  { region0: RenderPipelineSpec; region1: RenderPipelineSpec; region2: RenderPipelineSpec },
  {
    /** One block per view slot: dome faces draw before one submit. */
    uniforms: UniformBufferSpec;
    regionUniforms: UniformBufferSpec;
    regionPlaceholder: TextureSpec;
    volumeSampler: SamplerSpec;
    regionSampler: SamplerSpec;
  }
>;
