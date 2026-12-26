import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { AsteroidKeplerDef } from './AsteroidKeplerDef';

/**
 * The catalog's GPU rows and the compute that solves every row and lists the dots that show.
 * Rows are put by `uploadAsteroidRows`, read by `asteroidKeplerRows`, dropped by `clearAsteroidRows`.
 */
export type AsteroidKeplerSolver = Renderer<AsteroidKeplerDef>;
