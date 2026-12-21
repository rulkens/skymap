import { SCENE_PLANETS } from '../../../../../data/bodies/scenePlanets';

const GLINT_CAPACITY_MARGIN = 4;

/**
 * Upper bound on body glints drawn per frame: every `SCENE_PLANETS` entry packing as a glint in
 * one frame (the real set is a subset), plus headroom. Sized off the registry so it cannot go
 * stale as seeds are added; `packBodyGlints` stops at its staging capacity without an error.
 */
export const MAX_GLINTS = SCENE_PLANETS.length + GLINT_CAPACITY_MARGIN;
