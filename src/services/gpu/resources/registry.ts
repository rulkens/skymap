import type { RegistrySpec } from '../../../@types/rendering/resources/RegistrySpec';

export function registry<K, V>(): RegistrySpec<K, V> {
  return { kind: 'registry' };
}
