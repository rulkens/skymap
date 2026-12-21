import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { RegistrySpec } from '../../../../@types/rendering/resources/RegistrySpec';
import type { ScratchSpec } from '../../../../@types/rendering/resources/ScratchSpec';
import type { UniformRingSpec } from '../../../../@types/rendering/resources/UniformRingSpec';
import type { GalaxyCatalogGpu } from './GalaxyCatalogGpu';

/** The galaxy point sprites: one pipeline, the per-view uniform ring, and one `GalaxyCatalogGpu` per loaded catalog id. */
export type GalaxyPointDef = RendererDef<
  { points: RenderPipelineSpec },
  {
    uniforms: UniformRingSpec;
    scratch: ScratchSpec<Float32Array>;
    uploaded: RegistrySpec<string, GalaxyCatalogGpu>;
  }
>;
