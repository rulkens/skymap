import type { SelectionKindFacts } from '../@types/engine/layer/SelectionKindFacts';
import { asteroidsSelectionKinds } from '../layers/asteroids/selection/kinds';
import { blackHolesSelectionKinds } from '../layers/blackHoles/selection/kinds';
import { bodySelectionKinds } from '../layers/body/selection/kinds';
import { earthScenesSelectionKinds } from '../layers/earthScenes/selection/kinds';
import { galaxyCatalogSelectionKinds } from '../layers/galaxyCatalog/selection/kinds';
import { milkyWaySelectionKinds } from '../layers/milkyWay/selection/kinds';
import { missionsSelectionKinds } from '../layers/missions/selection/kinds';
import { probeSpheresSelectionKinds } from '../layers/probeSpheres/selection/kinds';
import { satellitesSelectionKinds } from '../layers/satellites/selection/kinds';
import { starCatalogSelectionKinds } from '../layers/starCatalog/selection/kinds';
import { stellarStreamsSelectionKinds } from '../layers/stellarStreams/selection/kinds';
import { structureSelectionKinds } from '../layers/structure/selection/kinds';
import { zoneOfAvoidanceSelectionKinds } from '../layers/zoneOfAvoidance/selection/kinds';

/**
 * `APP_COMPOSITION`'s selection kinds without loading any `layer.ts` (~2,100 modules). The order
 * must match `APP_COMPOSITION.layers`; tests/compositions/appSelectionKinds.test.ts pins it.
 */
export const APP_SELECTION_KINDS: readonly SelectionKindFacts[] = [
  ...galaxyCatalogSelectionKinds,
  ...starCatalogSelectionKinds,
  ...missionsSelectionKinds,
  ...satellitesSelectionKinds,
  ...asteroidsSelectionKinds,
  ...zoneOfAvoidanceSelectionKinds,
  ...stellarStreamsSelectionKinds,
  ...blackHolesSelectionKinds,
  ...milkyWaySelectionKinds,
  ...structureSelectionKinds,
  ...bodySelectionKinds,
  ...earthScenesSelectionKinds,
  ...probeSpheresSelectionKinds,
];
