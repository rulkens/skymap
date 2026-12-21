import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { KeyedSpec } from '../../../../@types/rendering/resources/KeyedSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { GalaxyCatalogRecord } from './GalaxyCatalogRecord';

/** The galaxy point sprites: one pipeline, the per-view uniform ring, and one `GalaxyCatalogRecord` per loaded catalog id. */
export type GalaxyPointDef = RendererDef<
  { points: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;

    /** One vertex buffer, fade block and source block per loaded catalog id; `uploadGalaxyCatalog` fills it, `unloadGalaxyCatalog` frees an entry. */
    uploaded: KeyedSpec<GalaxyCatalogRecord>;
  }
>;
