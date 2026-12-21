import type { KeyedSpec } from '../../../@types/rendering/resources/KeyedSpec';
import type { ResourceSpecRecord } from '../../../@types/rendering/resources/ResourceSpecRecord';

export function keyed<R extends ResourceSpecRecord>(
  label: string,
  make: (key: string) => R,
): KeyedSpec<R> {
  return { kind: 'keyed', label, make };
}
