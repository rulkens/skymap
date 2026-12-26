import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { AsteroidPickDef } from './AsteroidPickDef';

/** The dots as pick words into the overlay pick target; draws with `drawAsteroidPick`. */
export type AsteroidPickRenderer = Renderer<AsteroidPickDef>;
