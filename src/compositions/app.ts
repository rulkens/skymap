/**
 * The shipped app's composition. A module-level literal, not a factory: nothing here
 * reads the viewport or the URL at import time. `layers` is no longer pure DATA though
 * (Ruling 16) — a Layer's `create` pulls its renderers and `?worker`/`?static` modules
 * into every graph that value-imports this module, `SettingsPanel.tsx` included. Not the
 * store's: the settings reducer reaches each Layer's settings tuple via `appSettingsSlices`.
 */

import type { EngineComposition } from '../@types/engine/EngineComposition';
import { auroraLayer } from '../layers/aurora/layer';
import { asteroidsLayer } from '../layers/asteroids/layer';
import { APP_HOME } from './appHome';
import { blackHolesLayer } from '../layers/blackHoles/layer';
import { bodyLayer } from '../layers/body/layer';
import { constellationsLayer } from '../layers/constellations/layer';
import { cosmicHorizonLayer } from '../layers/cosmicHorizon/layer';
import { cosmicWebDensityLayer } from '../layers/cosmicWebDensity/layer';
import { cosmicWebFilamentsLayer } from '../layers/cosmicWebFilaments/layer';
import { earthScenesLayer } from '../layers/earthScenes/layer';
import { flowLayer } from '../layers/flow/layer';
import { galaxyCatalogLayer } from '../layers/galaxyCatalog/layer';
import { interstellarDustLayer } from '../layers/interstellarDust/layer';
import { lightTimeLayer } from '../layers/lightTime/layer';
import { localBubbleLayer } from '../layers/localBubble/layer';
import { milkyWayLayer } from '../layers/milkyWay/layer';
import { probeSpheresLayer } from '../layers/probeSpheres/layer';
import { missionsLayer } from '../layers/missions/layer';
import { satellitesLayer } from '../layers/satellites/layer';
import { starCatalogLayer } from '../layers/starCatalog/layer';
import { stellarStreamsLayer } from '../layers/stellarStreams/layer';
import { structureLayer } from '../layers/structure/layer';
import { zoneOfAvoidanceLayer } from '../layers/zoneOfAvoidance/layer';

export const APP_COMPOSITION = {
  layers: [
    galaxyCatalogLayer,
    starCatalogLayer,
    cosmicWebDensityLayer,
    cosmicWebFilamentsLayer,
    flowLayer,
    missionsLayer,
    satellitesLayer,
    auroraLayer,
    asteroidsLayer,
    zoneOfAvoidanceLayer,
    localBubbleLayer,
    interstellarDustLayer,
    stellarStreamsLayer,
    lightTimeLayer,
    cosmicHorizonLayer,
    constellationsLayer,
    blackHolesLayer,
    milkyWayLayer,
    structureLayer,
    bodyLayer,
    earthScenesLayer,
    probeSpheresLayer,
  ] as const,
  home: APP_HOME,
} satisfies EngineComposition<
  readonly [
    typeof galaxyCatalogLayer,
    typeof starCatalogLayer,
    typeof cosmicWebDensityLayer,
    typeof cosmicWebFilamentsLayer,
    typeof flowLayer,
    typeof missionsLayer,
    typeof satellitesLayer,
    typeof auroraLayer,
    typeof asteroidsLayer,
    typeof zoneOfAvoidanceLayer,
    typeof localBubbleLayer,
    typeof interstellarDustLayer,
    typeof stellarStreamsLayer,
    typeof lightTimeLayer,
    typeof cosmicHorizonLayer,
    typeof constellationsLayer,
    typeof blackHolesLayer,
    typeof milkyWayLayer,
    typeof structureLayer,
    typeof bodyLayer,
    typeof earthScenesLayer,
    typeof probeSpheresLayer,
  ]
>;
