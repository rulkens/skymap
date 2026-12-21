import type { ScratchSpec } from '../../../@types/rendering/resources/ScratchSpec';

export function scratch<T>(label: string, make: () => T): ScratchSpec<T> {
  return { kind: 'scratch', label, make };
}
