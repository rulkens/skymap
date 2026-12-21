import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../src/@types/rendering/RendererDef';

/** The point clouds as opaque, depth-tested quads: nearest wins per pixel, which buys the missing sort. */
export type LidarPointDef = RendererDef<{ points: RenderPipelineSpec }, Record<never, never>>;
