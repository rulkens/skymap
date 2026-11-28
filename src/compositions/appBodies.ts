/**
 * APP_BODY_REGISTRY: every composed Layer's body rows, collected by direct import of
 * each Layer's `bodies/` file, never `layer.ts` or `APP_COMPOSITION` (see `appVisibility.ts`).
 * A host's Layer (the stars' Sun, body's Earth) comes before the Layers whose rows orbit it; the solver
 * reorders by focus, so this is reading order only.
 */

import type { LayerBody } from '../@types/engine/layer/LayerBody';
import { STAR_CATALOG_BODY_ROWS } from '../layers/starCatalog/bodies/starCatalogBodyRows';
import { BODY_BODY_ROWS } from '../layers/body/bodies/bodyBodyRows';
import { MISSIONS_BODY_ROWS } from '../layers/missions/bodies/missionsBodyRows';
import { EARTH_SCENES_BODY_ROWS } from '../layers/earthScenes/bodies/earthScenesBodyRows';
import { PROBE_SPHERES_BODY_ROWS } from '../layers/probeSpheres/bodies/probeSpheresBodyRows';
import { EYE_BODY_ROWS } from '../layers/eye/bodies/eyeBodyRows';

export const APP_BODY_REGISTRY: readonly LayerBody[] = [
  ...STAR_CATALOG_BODY_ROWS,
  ...BODY_BODY_ROWS,
  ...MISSIONS_BODY_ROWS,
  ...EARTH_SCENES_BODY_ROWS,
  ...PROBE_SPHERES_BODY_ROWS,
  ...EYE_BODY_ROWS,
];
