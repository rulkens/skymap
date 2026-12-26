import type { Renderer } from './Renderer';
import type { RendererDef } from './RendererDef';

/** Async work outside the frame (uploads, bakes, mips): lives in a `jobs/` folder, may await its own pipelines, never runs inside a pass. */
export type JobFn<D extends RendererDef, A extends unknown[], T> = (
  renderer: Renderer<D>,
  ...args: A
) => Promise<T>;
