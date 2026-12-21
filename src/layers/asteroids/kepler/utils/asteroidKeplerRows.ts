import type { AsteroidKeplerRows } from '../@types/AsteroidKeplerRows';
import type { AsteroidKeplerSolver } from '../@types/AsteroidKeplerSolver';

/** The uploaded catalog's rows, or null before an upload and after `clearAsteroidRows`. */
export function asteroidKeplerRows(solver: AsteroidKeplerSolver): AsteroidKeplerRows | null {
  return solver.resources.rows.get('rows') ?? null;
}
