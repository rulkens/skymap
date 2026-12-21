import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { KeyedSpec } from '../../../../@types/rendering/resources/KeyedSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { GalaxyCatalogRecord } from './GalaxyCatalogRecord';

/** The galaxy point sprites: one pipeline, the per-view uniform ring, and one `GalaxyCatalogRecord` per loaded catalog id. */
export type GalaxyPointDef = RendererDef<
  { points: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    scratch: FloatScratchSpec;
    /** One FadeUniforms block, written and uploaded within one call. */
    fadeScratch: FloatScratchSpec;
    uploaded: KeyedSpec<GalaxyCatalogRecord>;
  }
>;
