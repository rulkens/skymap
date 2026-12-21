import { SEEDED_STAR_CATALOGS } from './seededStarCatalogs';

/** The most stars one view can hold: the whole seeded roster (the unresolved set is a subset of it). */
export const STAR_POINT_CAPACITY = Object.values(SEEDED_STAR_CATALOGS).flat().length;
