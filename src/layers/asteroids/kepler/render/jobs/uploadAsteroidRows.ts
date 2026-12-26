import type { AsteroidCatalog } from '../../../catalog/@types/AsteroidCatalog';
import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { AsteroidKeplerDef } from '../../@types/AsteroidKeplerDef';
import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import { setBufferData } from '../../../../../services/gpu/resources/setBufferData';
import { ASTEROID_DRAW_ARGS } from '../../data/asteroidDrawArgs.constants';

/** Replaces the solver's rows with `catalog`'s: the element columns, and the empty kept list the compute fills. */
export const uploadAsteroidRows: JobFn<
  AsteroidKeplerDef,
  [catalog: AsteroidCatalog],
  void
> = async (solver, catalog) => {
  const { device, resources } = solver;
  setBufferData(device, resources.elementsA, catalog.elementsA);
  setBufferData(device, resources.elementsB, catalog.elementsB);
  setBufferData(device, resources.extra, catalog.extra);
  // The kept list is rewritten by the compute each frame; a fresh buffer starts zeroed.
  ensureBufferBytes(device, resources.visible, catalog.count * 16);
  ensureBufferBytes(device, resources.visibleTags, catalog.count * 4);
  setBufferData(device, resources.draws, ASTEROID_DRAW_ARGS);
};
