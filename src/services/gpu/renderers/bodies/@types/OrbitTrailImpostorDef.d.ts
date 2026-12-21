import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';

/**
 * The `orbit-trail-impostor` debug overlay: one pipeline, no resources (it draws over the ribbon's
 * instances). Its own renderer so a pass declares it only while the overlay is on, and the normal
 * path never compiles it.
 */
export type OrbitTrailImpostorDef = RendererDef<
  { impostor: RenderPipelineSpec },
  Record<never, never>
>;
