import type { AsteroidKeplerSolver } from '../../@types/AsteroidKeplerSolver';

/** Destroys the uploaded catalog's rows, if any. */
export async function clearAsteroidRows(solver: AsteroidKeplerSolver): Promise<void> {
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
}
