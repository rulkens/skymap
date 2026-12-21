import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { SamplerSpec } from '../../../../../@types/rendering/resources/SamplerSpec';
import type { StorageBufferSpec } from '../../../../../@types/rendering/resources/StorageBufferSpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../../../@types/rendering/resources/VertexBufferSpec';

/**
 * The label renderer's definition: a leader and a glyph pipeline for each of the three occlusion
 * variants (plain, sampled body depth, dome mask), and the buffers sized for one director's records.
 */
export type LabelDef = RendererDef<
  {
    plainGlyphs: RenderPipelineSpec;
    plainLeaders: RenderPipelineSpec;
    occludeGlyphs: RenderPipelineSpec;
    occludeLeaders: RenderPipelineSpec;
    maskGlyphs: RenderPipelineSpec;
    maskLeaders: RenderPipelineSpec;
  },
  {
    uniforms: UniformBufferSpec;
    records: StorageBufferSpec;
    styles: StorageBufferSpec;
    glyphs: VertexBufferSpec;
    corners: VertexBufferSpec;
    depthFrame: UniformBufferSpec;
    atlas: TextureSpec;
    sampler: SamplerSpec;
  }
>;
