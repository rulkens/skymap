import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { FloatScratchSpec } from '../../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../../../@types/rendering/resources/VertexBufferSpec';

/** The glint renderer's definition: one additive pipeline, a camera uniform, one fixed-capacity instance buffer. */
export type BodyGlintDef = RendererDef<
  { glints: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    instances: VertexBufferSpec;
    /** Instance column: each glint's camera-relative position, `MAX_GLINTS` of them. */
    position: FloatScratchSpec;
    /** Instance column: each glint's tint. */
    color: FloatScratchSpec;
    /** Instance column: each glint's brightness. */
    brightness: FloatScratchSpec;
  }
>;
