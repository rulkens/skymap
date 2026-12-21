import type { ScratchSize } from '../../../@types/rendering/resources/ScratchSize';
import type { ScratchSpec } from '../../../@types/rendering/resources/ScratchSpec';

export function scratch<Size extends ScratchSize>(label: string, size: Size): ScratchSpec<Size> {
  return { kind: 'scratch', label, size };
}
