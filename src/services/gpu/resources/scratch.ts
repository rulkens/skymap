import type { ScratchSize } from '../../../@types/rendering/resources/ScratchSize';
import type { ScratchSpec } from '../../../@types/rendering/resources/ScratchSpec';

/**
 * CPU memory the renderer's functions refill each frame: an instance staging array (`{ floats }`,
 * a `Float32Array`) or a typed-view backing (`{ bytes }`, an `ArrayBuffer`). Not for a uniform
 * struct: `writeUniformBuffer` stages those itself. It cannot grow (use `scratchPool`
 * for a variable size). Never an app fact: those live in the store or an asset slot.
 */
export function scratch<Size extends ScratchSize>(label: string, size: Size): ScratchSpec<Size> {
  return { kind: 'scratch', label, size };
}
