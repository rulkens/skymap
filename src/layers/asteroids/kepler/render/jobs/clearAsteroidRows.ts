import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { AsteroidKeplerDef } from '../../@types/AsteroidKeplerDef';
import { clearBuffer } from '../../../../../services/gpu/resources/clearBuffer';

/** Destroys the uploaded catalog's rows, if any. */
export const clearAsteroidRows: JobFn<AsteroidKeplerDef, [], void> = async (solver) => {
  const { elementsA, elementsB, extra, visible, visibleTags, draws } = solver.resources;
  for (const slot of [elementsA, elementsB, extra, visible, visibleTags, draws]) clearBuffer(slot);
};
