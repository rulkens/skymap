import type { Ready } from './Ready';
import type { RendererDef } from './RendererDef';

/** A frame function inside a compute pass: lives in a `dispatch/` folder, never awaits, never compiles. */
export type DispatchFn<D extends RendererDef, A extends unknown[]> = (
  pass: GPUComputePassEncoder,
  renderer: Ready<D>,
  ...args: A
) => void;
