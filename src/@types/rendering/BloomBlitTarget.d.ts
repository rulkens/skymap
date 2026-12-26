import type { Ready } from './Ready';
import type { BloomDef } from './BloomDef';
import type { BloomFilmDef } from './BloomFilmDef';

/** Either bloom renderer: both share the sampler and the slotted uniform buffer one blit binds. */
export type BloomBlitTarget = Ready<BloomDef> | Ready<BloomFilmDef>;
