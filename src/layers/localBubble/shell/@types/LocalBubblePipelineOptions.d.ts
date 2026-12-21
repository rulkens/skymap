import type { ShellMeshDtype } from '../../@types/ShellMeshDtype';
import type { LocalBubbleRendererOptions } from './LocalBubbleRendererOptions';

/** `localBubblePipeline`'s options: the renderer's, plus the mesh dtype whose vertex format it reads. */
export type LocalBubblePipelineOptions = LocalBubbleRendererOptions & {
  readonly dtype: ShellMeshDtype;
};
