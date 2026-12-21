import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { SamplerSpec } from '../../../../@types/rendering/resources/SamplerSpec';
import type { ScratchSpec } from '../../../../@types/rendering/resources/ScratchSpec';
import type { TextureSpec } from '../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { SchwarzschildDeflectionLut } from './SchwarzschildDeflectionLut';

/**
 * The lens's definition: one fullscreen-triangle pipeline over its uniform block, the
 * deflection LUT (the CPU table and the texture uploaded from it) and the sky sampler.
 */
export type BlackHoleLensingDef = RendererDef<
  { lens: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    uniformWords: ScratchSpec<Float32Array>;
    lutTexture: TextureSpec;
    lut: ScratchSpec<SchwarzschildDeflectionLut>;
    sampler: SamplerSpec;
  }
>;
