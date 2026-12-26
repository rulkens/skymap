import type { BloomDef } from './BloomDef';
import type { BloomFilmDef } from './BloomFilmDef';
import type { Ready } from './Ready';

/** The bloom renderers a frame draws with; `film` is null while neither streak nor veil is on. */
export type ReadyBloom = {
  readonly bloom: Ready<BloomDef>;
  readonly film: Ready<BloomFilmDef> | null;
};
