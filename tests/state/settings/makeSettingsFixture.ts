/**
 * makeSettingsFixture — one shared `EngineSettingsState` builder for the
 * settings-store unit tests.
 *
 * Every reducer / selector / store / action test needs a full, type-faithful
 * `EngineSettingsState`. Rather than re-inline the ~30-line literal in each
 * file (where it would drift the moment a cluster gains a field), they all
 * build it here. This IS the engine's boot value (`INITIAL_SETTINGS`) plus
 * overrides, not an independent mirror: each Layer cluster spreads that
 * slice's own production `initialState`, with item rows re-DERIVED from
 * `GALAXY_CATALOG_IDS` / `STAR_CATALOG_IDS` / `BODY_SOURCE_IDS` / `STRUCTURE_IDS`.
 * Deriving the item keys (rather than hand-listing them) means adding a
 * catalog or category can't silently leave the fixture stale.
 *
 * One deliberate divergence from the boot value: every galaxy catalog row is
 * `enabled: true` here, whereas `INITIAL_SETTINGS` boots the DESI patches
 * disabled. Reducer/selector tests want a uniform all-on baseline they can
 * flip bits off of — a boot-shaped fixture would couple every "toggle X"
 * test to which catalogs happen to ship visible.
 *
 * `overrides` is a shallow top-level merge for the rare test that wants one
 * cluster swapped wholesale; reducer tests generally take the unmodified
 * fixture and assert on the result of the transition.
 */

import { GALAXY_CATALOG_IDS } from '../../../src/data/galaxyCatalog/galaxyCatalogIds';
import { STAR_CATALOG_IDS } from '../../../src/data/starCatalog/starCatalogIds';
import { BODY_SOURCE_IDS } from '../../../src/data/bodies/bodySourceIds';
import { STRUCTURE_IDS } from '../../../src/data/structure/structureIds';
import { debugSlice } from '../../../src/state/settings/core/debugSlice';
import { extinctionSlice } from '../../../src/state/settings/core/extinctionSlice';
import {
  DEFAULT_ALIGN_SEC,
  DEFAULT_RAMP_SEC,
  DEFAULT_LINGER,
  DEFAULT_LINGER_SEC,
  DEFAULT_SPLINE,
  DEFAULT_TURN_DELAY,
  DEFAULT_LOOK_AHEAD,
  DEFAULT_PASS_BY_OFFSET,
  DEFAULT_PASS_BY_DIR,
} from '../../../src/services/engine/animation/pathDefaults';
import {
  DEFAULT_BLOOM_ENABLED,
  DEFAULT_BLOOM_STRENGTH,
  DEFAULT_BLOOM_THRESHOLD,
  DEFAULT_EXPOSURE,
  DEFAULT_HDR_ENABLED,
  DEFAULT_HDR_KNEE,
  DEFAULT_HDR_HEADROOM,
  DEFAULT_ORIENTATION,
  DEFAULT_TONE_MAP_CURVE,
} from '../../../src/data/defaults';
import { initialState as blackHolesInitialState } from '../../../src/layers/blackHoles/state/blackHoles/initialState';
import { initialState as blackHoleLensingTuningInitialState } from '../../../src/layers/blackHoles/state/lensingTuning/initialState';
import { initialState as missionsInitialState } from '../../../src/layers/missions/state/missions/initialState';
import { initialState as sStarTrailsInitialState } from '../../../src/layers/starCatalog/state/sStarTrails/initialState';
import { initialState as missionTrailsInitialState } from '../../../src/layers/missions/state/missionTrails/initialState';
import { initialState as orbitTrailsInitialState } from '../../../src/layers/body/state/orbitTrails/initialState';
import { initialState as surfaceTileDebugInitialState } from '../../../src/layers/body/state/surfaceTileDebug/initialState';
import { initialState as terrainPickMarkerInitialState } from '../../../src/layers/body/state/terrainPickMarker/initialState';
import { initialState as earthInitialState } from '../../../src/layers/body/state/earth/initialState';
import { initialState as flowInitialState } from '../../../src/layers/flow/state/flow/initialState';
import { initialState as volumesInitialState } from '../../../src/layers/cosmicWebDensity/state/cosmicWebDensity/initialState';
import { pickingInitialState } from '../../../src/state/settings/core/pickingSlice';
import { timelineInitialState } from '../../../src/state/settings/core/timelineSlice';
import { initialState as milkyWayInitialState } from '../../../src/layers/milkyWay/state/milkyWay/initialState';
import { initialState as zoneOfAvoidanceInitialState } from '../../../src/layers/zoneOfAvoidance/state/zoneOfAvoidance/initialState';
import { initialState as lightTimeInitialState } from '../../../src/layers/lightTime/state/lightTime/initialState';
import { initialState as auroraInitialState } from '../../../src/layers/aurora/state/aurora/initialState';
import { initialState as cosmicHorizonInitialState } from '../../../src/layers/cosmicHorizon/state/cosmicHorizon/initialState';
import { initialState as galaxyCatalogsInitialState } from '../../../src/layers/galaxyCatalog/state/galaxyCatalogs/initialState';
import { initialState as biasInitialState } from '../../../src/layers/galaxyCatalog/state/bias/initialState';
import { initialState as thumbnailsInitialState } from '../../../src/layers/galaxyCatalog/state/thumbnails/initialState';
import { initialState as starCatalogsInitialState } from '../../../src/layers/starCatalog/state/starCatalogs/initialState';
import { initialState as filamentsInitialState } from '../../../src/layers/cosmicWebFilaments/state/cosmicWebFilaments/initialState';
import { initialState as localBubbleInitialState } from '../../../src/layers/localBubble/state/localBubble/initialState';
import { initialState as interstellarDustInitialState } from '../../../src/layers/interstellarDust/state/interstellarDust/initialState';
import { initialState as stellarStreamsInitialState } from '../../../src/layers/stellarStreams/state/stellarStreams/initialState';
import { initialState as probeSpheresInitialState } from '../../../src/layers/probeSpheres/state/probeSpheres/initialState';
import { initialState as satellitesInitialState } from '../../../src/layers/satellites/state/satellites/initialState';
import { initialState as satelliteTuningInitialState } from '../../../src/layers/satellites/state/satelliteTuning/initialState';
import { initialState as asteroidsInitialState } from '../../../src/layers/asteroids/state/asteroids/initialState';
import { initialState as asteroidTuningInitialState } from '../../../src/layers/asteroids/state/asteroidTuning/initialState';
import { initialState as constellationsInitialState } from '../../../src/layers/constellations/state/constellations/initialState';
import { DEBUG_OVERLAY_ROWS } from '../../../src/data/debug/debugOverlayRows';
import { DEFAULT_CAMERA_CONTROLS } from '../../../src/data/camera/openSpaceNavigation';
import { DEFAULT_FOCUS_MOVES } from '../../../src/data/camera/focusMoveDefaults';
import { DEFAULT_FILM } from '../../../src/data/film/filmDefaults';

import type { EngineSettingsState } from '../../../src/@types/settings/EngineSettingsState';
import type { DebugOverlayKey } from '../../../src/@types/data/debug/DebugOverlayKey';
import type { GalaxyCatalogId } from '../../../src/layers/galaxyCatalog/@types/GalaxyCatalogId';
import type { GalaxyCatalogItemSettings } from '../../../src/layers/galaxyCatalog/@types/GalaxyCatalogItemSettings';
import type { StarCatalogId } from '../../../src/layers/starCatalog/@types/StarCatalogId';
import type { StarCatalogItemSettings } from '../../../src/layers/starCatalog/@types/StarCatalogItemSettings';
import type { BodySourceId } from '../../../src/@types/data/body/BodySourceId';
import type { BodyItemSettings } from '../../../src/layers/body/@types/BodyItemSettings';
import type { StructureId } from '../../../src/@types/data/structure/StructureId';
import type { StructureItemSettings } from '../../../src/@types/settings/StructureItemSettings';

export function makeSettingsFixture(
  overrides: Partial<EngineSettingsState> = {},
): EngineSettingsState {
  return {
    orientation: DEFAULT_ORIENTATION,
    cameraControls: DEFAULT_CAMERA_CONTROLS,
    focusMoves: DEFAULT_FOCUS_MOVES,
    galaxyCatalogs: {
      ...galaxyCatalogsInitialState,
      items: Object.fromEntries(
        GALAXY_CATALOG_IDS.map((id) => [id, { enabled: true, labelEnabled: true }]),
      ) as Record<GalaxyCatalogId, GalaxyCatalogItemSettings>,
    },
    tonemap: {
      exposure: DEFAULT_EXPOSURE,
      curve: DEFAULT_TONE_MAP_CURVE,
    },
    hdr: {
      enabled: DEFAULT_HDR_ENABLED,
      knee: DEFAULT_HDR_KNEE,
      headroom: DEFAULT_HDR_HEADROOM,
    },
    bloom: {
      enabled: DEFAULT_BLOOM_ENABLED,
      strength: DEFAULT_BLOOM_STRENGTH,
      threshold: DEFAULT_BLOOM_THRESHOLD,
    },
    film: DEFAULT_FILM,
    extinction: extinctionSlice.getInitialState(),
    bias: { ...biasInitialState },
    thumbnails: { ...thumbnailsInitialState },
    milkyWay: { ...milkyWayInitialState },
    zoneOfAvoidance: { ...zoneOfAvoidanceInitialState },
    lightTime: { ...lightTimeInitialState },
    cosmicHorizon: { ...cosmicHorizonInitialState },
    aurora: { ...auroraInitialState },
    blackHoles: { items: { ...blackHolesInitialState.items } },
    blackHoleLensingTuning: { ...blackHoleLensingTuningInitialState },
    cosmicWebFilaments: { ...filamentsInitialState },
    localBubble: { ...localBubbleInitialState },
    interstellarDust: {
      ...interstellarDustInitialState,
      glow: { ...interstellarDustInitialState.glow },
      extinction: { ...interstellarDustInitialState.extinction },
    },
    probeSpheres: { ...probeSpheresInitialState },
    satellites: { ...satellitesInitialState },
    satelliteTuning: { ...satelliteTuningInitialState },
    asteroids: { ...asteroidsInitialState, items: { ...asteroidsInitialState.items } },
    asteroidTuning: { ...asteroidTuningInitialState },
    stellarStreams: {
      ...stellarStreamsInitialState,
      streak: { ...stellarStreamsInitialState.streak },
      haze: { ...stellarStreamsInitialState.haze },
    },
    constellations: { ...constellationsInitialState },
    orbitTrails: { ...orbitTrailsInitialState },
    surfaceTileDebug: { overlays: { ...surfaceTileDebugInitialState.overlays } },
    terrainPickMarker: { ...terrainPickMarkerInitialState },
    missions: { ...missionsInitialState },
    missionTrails: { ...missionTrailsInitialState },
    sStarTrails: { ...sStarTrailsInitialState },
    earth: { ...earthInitialState },
    starCatalogs: {
      ...starCatalogsInitialState,
      items: Object.fromEntries(
        STAR_CATALOG_IDS.map((id) => [id, { enabled: true, labelEnabled: true }]),
      ) as Record<StarCatalogId, StarCatalogItemSettings>,
    },
    bodies: {
      items: Object.fromEntries(
        BODY_SOURCE_IDS.map((id) => [id, { enabled: true, labelEnabled: true }]),
      ) as Record<BodySourceId, BodyItemSettings>,
    },
    cosmicWebDensity: { ...volumesInitialState, items: { ...volumesInitialState.items } },
    flow: { ...flowInitialState },
    labels: { focusedOnly: false },
    picking: { ...pickingInitialState },
    timeline: { ...timelineInitialState },
    debug: {
      overlays: Object.fromEntries(DEBUG_OVERLAY_ROWS.map((row) => [row.key, false])) as Record<
        DebugOverlayKey,
        boolean
      >,
      disabledPasses: {},
      matteWhite: false,
      meshAmbient: 0,
      meshSelfBounce: 0,
      meshNoShadows: false,
      meshShadowTuning: { ...debugSlice.getInitialState().meshShadowTuning },
      siteSeatOffsetsM: {},
      renderStrategy: 'auto',
      clipPathInspect: {
        clipId: null,
        scrub01: 0,
        align: DEFAULT_ALIGN_SEC,
        rampSec: DEFAULT_RAMP_SEC,
        linger: DEFAULT_LINGER,
        lingerSec: DEFAULT_LINGER_SEC,
        spline: DEFAULT_SPLINE,
        turnDelay: DEFAULT_TURN_DELAY,
        lookAhead: DEFAULT_LOOK_AHEAD,
        passByOffset: DEFAULT_PASS_BY_OFFSET,
        passByDir: DEFAULT_PASS_BY_DIR,
        active: {
          align: false,
          rampSec: false,
          linger: false,
          spline: false,
          passBy: false,
        },
      },
    },
    structures: {
      items: Object.fromEntries(
        STRUCTURE_IDS.map((c) => [c, { enabled: true, labelEnabled: true }]),
      ) as Record<StructureId, StructureItemSettings>,
    },
    ...overrides,
  };
}
