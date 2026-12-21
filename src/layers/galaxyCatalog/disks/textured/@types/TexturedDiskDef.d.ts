import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { RegistrySpec } from '../../../../../@types/rendering/resources/RegistrySpec';
import type { SamplerSpec } from '../../../../../@types/rendering/resources/SamplerSpec';
import type { ScratchSpec } from '../../../../../@types/rendering/resources/ScratchSpec';
import type { UniformRingSpec } from '../../../../../@types/rendering/resources/UniformRingSpec';
import type { VertexBufferSpec } from '../../../../../@types/rendering/resources/VertexBufferSpec';

/**
 * The textured galaxy disks: a uniform per view slot (the sky-capture sweep draws several times
 * per submit), one instance buffer, and the atlas and hi-res views, which arrive late into `views`
 * under 'atlas' and 'hiRes'.
 */
export type TexturedDiskDef = RendererDef<
  { disk: RenderPipelineSpec },
  {
    uniforms: UniformRingSpec;
    uniformScratch: ScratchSpec<Float32Array>;
    instances: VertexBufferSpec;
    instanceScratch: ScratchSpec<Float32Array>;
    views: RegistrySpec<string, GPUTextureView>;
    atlasSampler: SamplerSpec;
    hiResSampler: SamplerSpec;
  }
>;
