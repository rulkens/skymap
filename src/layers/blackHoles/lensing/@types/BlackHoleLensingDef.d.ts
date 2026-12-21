import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { SamplerSpec } from '../../../../@types/rendering/resources/SamplerSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { TextureSpec } from '../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The lens's definition: one fullscreen-triangle pipeline over its uniform block, the
 * deflection LUT texture (built once at creation from `buildSchwarzschildDeflectionLut`) and the sky sampler.
 */
export type BlackHoleLensingDef = RendererDef<
  { lens: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    uniformWords: FloatScratchSpec;
    lutTexture: TextureSpec;
    sampler: SamplerSpec;
  }
>;
