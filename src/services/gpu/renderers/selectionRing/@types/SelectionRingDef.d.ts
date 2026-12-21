import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/** The ring's definition: the plain and the scene-occluded pipeline, camera + selection uniforms, and the (never written) depth-frame record the shared coverage joint requires. */
export type SelectionRingDef = RendererDef<
  { plain: RenderPipelineSpec; occlude: RenderPipelineSpec },
  { camera: UniformBufferSpec; selection: UniformBufferSpec; depthFrame: UniformBufferSpec }
>;
