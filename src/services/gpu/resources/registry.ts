import type { RegistrySpec } from '../../../@types/rendering/resources/RegistrySpec';

export function registry<V>(label: string): RegistrySpec<V> {
  return { kind: 'registry', label };
}
