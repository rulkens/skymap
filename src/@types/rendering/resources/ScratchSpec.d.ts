import type { ScratchSize } from './ScratchSize';

/**
 * CPU memory a renderer's functions reuse each frame (a uniform image, an instance staging
 * array), made once at the given size: `{ floats }` yields a `Float32Array`, `{ u32s }` a `Uint32Array`, `{ f64s }` a `Float64Array`, `{ bytes }` an
 * `ArrayBuffer`. Not for a uniform struct (`writeUniformBuffer` stages those itself). It cannot grow
 * (`scratchColumns` for a variable size) and is never an app fact: those live in the store or an asset slot.
 */
export type ScratchSpec<Size extends ScratchSize = ScratchSize> = {
  readonly kind: 'scratch';
  readonly size: Size;
};
