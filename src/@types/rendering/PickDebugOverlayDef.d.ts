import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from './RendererDef';
import type { UniformBufferSpec } from './resources/UniformBufferSpec';

/** Pick overlay: one pipeline, and the buffer holding the pick code drawn dimmed. */
export type PickDebugOverlayDef = RendererDef<
  { overlay: RenderPipelineSpec },
  { dimCode: UniformBufferSpec }
>;
