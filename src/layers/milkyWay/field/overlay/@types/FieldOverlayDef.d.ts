import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../../@types/rendering/RendererDef';

/** The tool's three diagnostic overlays: the ISM map, its orientation field and the SF-event bubbles. No resources: each draw binds what it reads. */
export type FieldOverlayDef = RendererDef<
  {
    ismMapPresent: RenderPipelineSpec;
    orientationPresent: RenderPipelineSpec;
    bubblePresent: RenderPipelineSpec;
  },
  Record<never, never>
>;
