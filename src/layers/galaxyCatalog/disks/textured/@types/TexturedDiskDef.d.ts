import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { SamplerSpec } from '../../../../../@types/rendering/resources/SamplerSpec';
import type { FloatScratchSpec } from '../../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../../../@types/rendering/resources/VertexBufferSpec';

/**
 * The textured galaxy disks: a uniform per view slot (the sky-capture sweep draws several times
 * per submit), one instance buffer, and the atlas and hi-res views, which arrive late into `views`
 * under 'atlas' and 'hiRes'.
 */
export type TexturedDiskDef = RendererDef<
  { disk: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    instances: VertexBufferSpec;

    /** Instance column `posSize` (xyz, extent), packed by `drawTexturedDisks` then uploaded to `instances` each draw. */
    posSize: FloatScratchSpec;
    /** Instance column `uvRect` (atlas u0, v0, u1, v1). */
    uvRect: FloatScratchSpec;
    /** Instance column `orient` (axisRatio, PA, fadeAlpha). */
    orient: FloatScratchSpec;
    /** Instance column `hiRes` (layer, crossfade, nucleus offset xy). */
    hiRes: FloatScratchSpec;
    atlasSampler: SamplerSpec;
    hiResSampler: SamplerSpec;
  }
>;
