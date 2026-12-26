import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { AsteroidPointDef } from './AsteroidPointDef';

/** One additive dot per row the Kepler solver kept; draws with `drawAsteroidPoints`. */
export type AsteroidPointRenderer = Renderer<AsteroidPointDef>;
