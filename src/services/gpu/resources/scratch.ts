import type { ScratchSize } from '../../../@types/rendering/resources/ScratchSize';
import type { ScratchSpec } from '../../../@types/rendering/resources/ScratchSpec';

/**
 * A fixed-size CPU array (`{ floats }`) or byte buffer (`{ bytes }`) that a renderer refills
 * before each upload, such as instance data. A uniform struct needs none: `writeUniformBuffer`
 * has its own. For a size that changes, use `scratchPool`.
 */
export function scratch<Size extends ScratchSize>(label: string, size: Size): ScratchSpec<Size> {
  return { kind: 'scratch', label, size };
}
