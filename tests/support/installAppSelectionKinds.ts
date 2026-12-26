import type { SelectionKindFacts } from '../../src/@types/engine/layer/SelectionKindFacts';
import { asteroidsSelectionKinds } from '../../src/layers/asteroids/selection/kinds';
import { blackHolesSelectionKinds } from '../../src/layers/blackHoles/selection/kinds';
import { bodySelectionKinds } from '../../src/layers/body/selection/kinds';
import { earthScenesSelectionKinds } from '../../src/layers/earthScenes/selection/kinds';
import { galaxyCatalogSelectionKinds } from '../../src/layers/galaxyCatalog/selection/kinds';
import { milkyWaySelectionKinds } from '../../src/layers/milkyWay/selection/kinds';
import { missionsSelectionKinds } from '../../src/layers/missions/selection/kinds';
import { probeSpheresSelectionKinds } from '../../src/layers/probeSpheres/selection/kinds';
import { satellitesSelectionKinds } from '../../src/layers/satellites/selection/kinds';
import { starCatalogSelectionKinds } from '../../src/layers/starCatalog/selection/kinds';
import { stellarStreamsSelectionKinds } from '../../src/layers/stellarStreams/selection/kinds';
import { structureSelectionKinds } from '../../src/layers/structure/selection/kinds';
import { zoneOfAvoidanceSelectionKinds } from '../../src/layers/zoneOfAvoidance/selection/kinds';

import { installSelectionKinds } from '../../src/services/engine/selection/selectionKindOf';

/** `APP_COMPOSITION`'s selection kinds without loading any `layer.ts` (~2,100 modules). Order must match `APP_COMPOSITION.layers`; tests/compositions/appSelectionKinds.test.ts pins it. */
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

/** What `createLayers` installs when it boots the app composition, for tests that boot no engine. */
export function installAppSelectionKinds(): void {
  installSelectionKinds(APP_SELECTION_KINDS);
}
