import type { StateSpec } from '../../../@types/rendering/resources/StateSpec';

export function stateSpec<T>(label: string, init: () => T): StateSpec<T> {
  return { kind: 'state', label, init };
}
