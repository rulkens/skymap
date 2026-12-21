import { parseAsteroidCatalog } from './parseAsteroidCatalog';

/**
 * Task for the catalog decode: ~900k rows of trig take ~150 ms on a fast desktop and several
 * times that on a phone, which would stall the frame loop the moment the Layer turns on.
 */
export const asteroidCatalog = parseAsteroidCatalog;
