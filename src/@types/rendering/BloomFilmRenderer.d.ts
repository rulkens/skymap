import type { BloomFilmDef } from './BloomFilmDef';
import type { Renderer } from './Renderer';

/** The film look's anamorphic streak and veiling glare, drawn by `drawBloomBand`, `drawBloomStreak` and `drawBloomVeil`. */
export type BloomFilmRenderer = Renderer<BloomFilmDef>;
