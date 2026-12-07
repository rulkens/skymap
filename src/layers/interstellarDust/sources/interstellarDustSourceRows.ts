/** The Layer's `sources` field: the rows `compositions/appSources.ts` collects into `APP_SOURCE_REGISTRY`. */

import type { DustVolumeSourceEntry } from '../../../@types/data/volume/DustVolumeSourceEntry';

import { EDENHOFER_DUST_ENTRY } from './edenhofer-dust';

export const INTERSTELLAR_DUST_SOURCE_ROWS = [
  EDENHOFER_DUST_ENTRY,
] as const satisfies readonly DustVolumeSourceEntry[];
