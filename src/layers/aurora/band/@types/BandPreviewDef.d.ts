import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The Fluid debug view's strip and the curtain lines over it; the band drawn is handed to a draw. */
export type BandPreviewDef = RendererDef<
  { strip: RenderPipelineSpec; lines: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    /** `LineSet` for the lines as seeded, dim, under the others. */
    seededLines: UniformBufferSpec;
    /** `LineSet` for the lines of the stage shown. */
    shownLines: UniformBufferSpec;
  }
>;
