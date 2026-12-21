import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { MeshBuffersSpec } from '../../../../../@types/rendering/resources/MeshBuffersSpec';
import type { SamplerSpec } from '../../../../../@types/rendering/resources/SamplerSpec';
import type { BufferSlotSpec } from '../../../../../@types/rendering/resources/BufferSlotSpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';
import type { FloatScratchSpec } from '../../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The surface patches' definition: both culls of every shader variant, and the draw's fixed
 * resources (uniforms, patch records, the shared template indices, samplers, stand-ins for the
 * horizon atlas and the mesh-shadow array).
 */
export type SurfaceTileDef = RendererDef<
  {
    bareBack: RenderPipelineSpec;
    bareFront: RenderPipelineSpec;
    earthBack: RenderPipelineSpec;
    earthFront: RenderPipelineSpec;
  },
  {
    uniforms: UniformBufferSpec;
    uniformScratch: FloatScratchSpec;
    patches: BufferSlotSpec;
    indices: MeshBuffersSpec;
    baseSampler: SamplerSpec;
    atlasSampler: SamplerSpec;
    horizonStandIn: TextureSpec;
    meshShadowCasters: UniformBufferSpec;
    meshShadowSampler: SamplerSpec;
    meshShadowStandIn: TextureSpec;
  }
>;
