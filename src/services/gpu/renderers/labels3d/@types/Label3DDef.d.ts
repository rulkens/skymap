import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { LoadedFontAtlases } from '../../../../../@types/rendering/LoadedFontAtlases';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { KeyedSpec } from '../../../../../@types/rendering/resources/KeyedSpec';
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
    /** Glyph instance columns (one per `VsIn` field, `LABEL3D_MAX_GLYPHS` rows), filled before `uploadLabels3D` packs them into `instances`; the indices are whole numbers in floats. */
    localOffset: FloatScratchSpec;
    /** Glyph plane size column, atlas px. */
    localSize: FloatScratchSpec;
    /** Atlas UV rect column (u0, v0, u1, v1). */
    uvRect: FloatScratchSpec;
    /** Column: each glyph's index into `labels`. */
    labelIndex: FloatScratchSpec;
    /** Column: which of its label's `repeatCount` copies each glyph belongs to. */
    repeatIndex: FloatScratchSpec;
    /** Column: each glyph's atlas layer. */
    fontIndex: FloatScratchSpec;
    /** The font atlas under its one key, made by the first `uploadLabels3D`; empty until the fonts land. */
    atlas: KeyedSpec<{ texture: TextureSpec }, LoadedFontAtlases>;
    sampler: SamplerSpec;
  }
>;
