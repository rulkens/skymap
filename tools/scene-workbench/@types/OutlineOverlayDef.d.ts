import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../src/@types/rendering/RendererDef';
import type { RegistrySpec } from '../../../src/@types/rendering/resources/RegistrySpec';
import type { OutlineStage } from './OutlineStage';

/** The draw-mode ring: an edge line list and one instanced handle per corner, each staged in `stages` ('edges', 'corners'). */
export type OutlineOverlayDef = RendererDef<
  { edge: RenderPipelineSpec; handle: RenderPipelineSpec },
  { stages: RegistrySpec<string, OutlineStage> }
>;
