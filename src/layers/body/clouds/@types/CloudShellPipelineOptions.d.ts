import type { CloudShellRendererOptions } from './CloudShellRendererOptions';

/** `cloudShellPipeline`'s options: the renderer's, plus the cull variant (`'back'` outside the shell, `'front'` inside). */
export type CloudShellPipelineOptions = CloudShellRendererOptions & {
  readonly cullMode: 'back' | 'front';
};
