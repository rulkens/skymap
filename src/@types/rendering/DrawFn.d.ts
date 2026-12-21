import type { Ready } from './Ready';
import type { RendererDef } from './RendererDef';

/** A frame function inside a render pass: lives in a `draw/` folder, never awaits, never compiles. */
export type DrawFn<D extends RendererDef, A extends unknown[]> = (
  pass: GPURenderPassEncoder,
  renderer: Ready<D>,
  ...args: A
) => void;
