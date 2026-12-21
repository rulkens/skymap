import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The invisible pick billboard at the galactic centre: its own camera buffer (never the
 * draw-time one, which holds the last visual frame's pose), the static source block, and the
 * zeroed FadeUniforms every declared group needs bound.
 */
export type MilkyWayPickDef = RendererDef<
  { pick: RenderPipelineSpec },
  { camera: UniformBufferSpec; source: UniformBufferSpec; fade: UniformBufferSpec }
>;
