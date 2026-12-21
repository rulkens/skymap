import type { ResourceSpecRecord } from './ResourceSpecRecord';

/**
 * A resource record per key (per body), made on the key's first `resourcesFor`: a renderer that
 * serves 26 bodies pays for the few the user visits, not for all of them at boot.
 */
export type KeyedSpec<R extends ResourceSpecRecord = ResourceSpecRecord> = {
  readonly kind: 'keyed';
  readonly label: string;
  readonly make: (key: string) => R;
};
