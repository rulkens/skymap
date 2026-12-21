import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { ScratchSpec } from '../../../../../@types/rendering/resources/ScratchSpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * What a star or glow consumer binds for the dust: the τ = 0 placeholder row, the law's kRgb
 * uniform and the last kRgb written. No pipeline of its own: the consumers' pipelines list
 * `EXTINCTION_LAYOUT`.
 */
export type ExtinctionDef = RendererDef<
  Record<never, never>,
  {
    /** 1×1 rgba32uint, zero-filled: code 0 decodes to τ = 0, so nothing dims. */
    placeholder: TextureSpec;
    kRgb: UniformBufferSpec;
    /** The kRgb last written to `kRgb`, so a frame that moves nothing writes nothing. */
    kRgbWritten: ScratchSpec<{ floats: number }>;
  }
>;
