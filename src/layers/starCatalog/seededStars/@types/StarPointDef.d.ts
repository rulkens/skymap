import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { VertexBufferSpec } from '../../../../@types/rendering/resources/VertexBufferSpec';

/**
 * The seeded stars as points. One uniform buffer and one instance buffer each hold a block per
 * view slot: a sky-cubemap sweep draws once per face plus once for the real view, all before one
 * `submit()`, and a recorded draw reads its buffer only at submit (docs/RENDERER.md landmine #1).
 */
export type StarPointDef = RendererDef<
  { points: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    instances: VertexBufferSpec;
    /** Instance column `position` (camera-relative xyz), one view's stars. */
    position: FloatScratchSpec;
    /** Instance column `color` (linear RGB tint). */
    color: FloatScratchSpec;
    /** Instance column `absMag`. */
    absMag: FloatScratchSpec;
  }
>;
