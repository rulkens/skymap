import type { LetterboxDef } from './LetterboxDef';
import type { Renderer } from './Renderer';

/** The film look's two black bars, drawn into the swap target by `drawLetterbox`. */
export type LetterboxRenderer = Renderer<LetterboxDef>;
