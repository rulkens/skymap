import type { RegistrySpec } from '../../../@types/rendering/resources/RegistrySpec';

export function registry<K, V>(label: string): RegistrySpec<K, V> {
  return { kind: 'registry', label };
}
