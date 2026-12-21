import type { ScratchSize } from './ScratchSize';

/**
 * CPU memory a renderer's functions reuse each frame (a uniform image, an instance staging
 * array), made once at the given size. Never an app fact: those live in the store or an asset slot.
 */
export type ScratchSpec<Size extends ScratchSize = ScratchSize> = {
  readonly kind: 'scratch';
  readonly label: string;
  readonly size: Size;
};
