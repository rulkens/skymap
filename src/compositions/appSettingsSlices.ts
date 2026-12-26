/**
 * The Layer settings clusters this app composes in — one tuple per Layer,
 * imported from that Layer's own `state/slices.ts` rather than off
 * `APP_COMPOSITION` (see `galaxyCatalogLayerSettings` for the circular-type-alias
 * reason).
 */

import { blackHolesLayerSettings } from '../layers/blackHoles/state/slices';
import { bodyLayerSettings } from '../layers/body/state/slices';
import { constellationsLayerSettings } from '../layers/constellations/state/slices';
import { cosmicWebFilamentsLayerSettings } from '../layers/cosmicWebFilaments/state/slices';
import { flowLayerSettings } from '../layers/flow/state/slices';
import { galaxyCatalogLayerSettings } from '../layers/galaxyCatalog/state/slices';
import { localBubbleLayerSettings } from '../layers/localBubble/state/slices';
import { interstellarDustLayerSettings } from '../layers/interstellarDust/state/slices';
import { stellarStreamsLayerSettings } from '../layers/stellarStreams/state/slices';
import { milkyWayLayerSettings } from '../layers/milkyWay/state/slices';
import { starCatalogLayerSettings } from '../layers/starCatalog/state/slices';
import { structureLayerSettings } from '../layers/structure/state/slices';
import { cosmicWebDensityLayerSettings } from '../layers/cosmicWebDensity/state/slices';
import { zoneOfAvoidanceLayerSettings } from '../layers/zoneOfAvoidance/state/slices';
import { lightTimeLayerSettings } from '../layers/lightTime/state/slices';
import { missionsLayerSettings } from '../layers/missions/state/slices';
import { satellitesLayerSettings } from '../layers/satellites/state/slices';
import { auroraLayerSettings } from '../layers/aurora/state/slices';
import { asteroidsLayerSettings } from '../layers/asteroids/state/slices';
import { cosmicHorizonLayerSettings } from '../layers/cosmicHorizon/state/slices';
import { probeSpheresLayerSettings } from '../layers/probeSpheres/state/slices';

export const APP_SETTINGS_SLICE_REGISTRY = [
  ...blackHolesLayerSettings,
  ...bodyLayerSettings,
  ...constellationsLayerSettings,
  ...cosmicWebFilamentsLayerSettings,
  ...flowLayerSettings,
  ...galaxyCatalogLayerSettings,
  ...localBubbleLayerSettings,
  ...interstellarDustLayerSettings,
  ...stellarStreamsLayerSettings,
  ...milkyWayLayerSettings,
  ...starCatalogLayerSettings,
  ...structureLayerSettings,
  ...cosmicWebDensityLayerSettings,
  ...zoneOfAvoidanceLayerSettings,
  ...lightTimeLayerSettings,
  ...missionsLayerSettings,
  ...satellitesLayerSettings,
  ...auroraLayerSettings,
  ...asteroidsLayerSettings,
  ...cosmicHorizonLayerSettings,
  ...probeSpheresLayerSettings,
] as const;
