import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { AsteroidKeplerDef } from '../../@types/AsteroidKeplerDef';

/** Destroys the uploaded catalog's rows, if any. */
export const clearAsteroidRows: JobFn<AsteroidKeplerDef, [], void> = async (solver) => {
  const rows = solver.resources.rows.get('rows');
  if (rows === undefined) return;
  for (const buffer of [
    rows.elementsA,
    rows.elementsB,
    rows.extra,
    rows.visible,
    rows.visibleTags,
    rows.draws,
  ]) {
    buffer.destroy();
  }
  solver.resources.rows.delete('rows');
};
