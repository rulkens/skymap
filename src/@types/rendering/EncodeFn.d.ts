import type { Ready } from './Ready';
import type { RendererDef } from './RendererDef';

/** A frame function that opens its own passes on the caller's encoder: lives in an `encode/` folder, never awaits, never compiles. */
export type EncodeFn<D extends RendererDef, A extends unknown[]> = (
  encoder: GPUCommandEncoder,
  renderer: Ready<D>,
  ...args: A
) => void;
