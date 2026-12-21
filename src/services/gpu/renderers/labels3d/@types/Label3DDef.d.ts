import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { BytesScratchSpec } from '../../../../../@types/rendering/resources/BytesScratchSpec';
import type { FloatScratchSpec } from '../../../../../@types/rendering/resources/FloatScratchSpec';
import type { SamplerSpec } from '../../../../../@types/rendering/resources/SamplerSpec';
import type { StorageBufferSpec } from '../../../../../@types/rendering/resources/StorageBufferSpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../../../@types/rendering/resources/VertexBufferSpec';

/** The world-lettering renderer's definition: one additive pipeline, the camera, the per-label storage, the glyph instances and the font atlas. */
export type Label3DDef = RendererDef<
  { glyphs: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    labels: StorageBufferSpec;
    instances: VertexBufferSpec;
    corners: VertexBufferSpec;
    /** Every label's storage record, packed here before it is uploaded to `labels`. */
    labelStaging: FloatScratchSpec;
    /** Every glyph instance (f32 rect and u32 indices), packed here before it is uploaded to `instances`. */
    glyphStaging: BytesScratchSpec;
    atlas: TextureSpec;
    sampler: SamplerSpec;
  }
>;
