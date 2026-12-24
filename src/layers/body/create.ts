import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { BodyRuntime } from './@types/BodyRuntime';
import type { BodyFacts } from './@types/BodyFacts';
import { HDR_TARGET_FORMAT, FOREGROUND_DEPTH_FORMAT } from '../../data/renderTargetFormats';
import { SLAB_REVERSED_Z, NEAR0 } from '../../services/engine/frame/slabs';
import { createStarPointRenderer } from '../../services/gpu/renderers/starPoints/render/starPointRenderer';
import { createEarthRenderer } from './earth/render/earthRenderer';
import { createSurfaceTileRenderer } from './surfaceTiles/patch/render/surfaceTileRenderer';
import { createTerrainPickMarkerRenderer } from './terrainPick/render/terrainPickMarkerRenderer';
import { createTerrainPickCursor } from './terrainPick/subsystems/terrainPickCursor';
import { createTexturedBodyRenderer } from './spheres/render/texturedBodyRenderer';
import { createPlanetRenderer } from './spheres/render/planetRenderer';
import { createRingRenderer } from './rings/render/ringRenderer';
import { createCloudShellRenderer } from './clouds/render/cloudShellRenderer';
import { createAtmosphereRenderer } from './atmosphere/render/atmosphereRenderer';
import { createBodyTextureSlots } from './textures/load/bodyTextureSlots';
import { createEarthMeshSlot } from './earth/load/earthMeshSlot';
import { createBodyTextureAtlasSlot } from './textures/load/bodyTextureAtlasSlot';
import { createSurfaceTileStream } from './surfaceTiles/stream/subsystems/surfaceTileStream';
import { IDLE_SURFACE_TILE_PLAN } from './surfaceTiles/plan/subsystems/idleSurfaceTilePlan';
import { catalogPickCodes } from '../../utils/picking/catalogPickCodes';
import { BODY_SOURCE_ROWS } from './sources/bodySourceRows';
import { throttleWithTrailingCall } from '../../utils/throttle/throttleWithTrailingCall';
import { isCoarsePointer } from '../../utils/browser/isCoarsePointer';
import { horizonLookupConstants } from '../../utils/gpu/horizonLookupConstants';

/** The rate every textual DebugPanel readout refreshes at. */
const READOUT_INTERVAL_MS = 250;

/**
 * the body renderers, then the texture slots whose commits write them, then the
 * surface-tile stream. Every sphere-body renderer draws into the `foreground:0`
 * render-target row, so its pipeline formats share HDR_TARGET_FORMAT/FOREGROUND_DEPTH_FORMAT
 * with that row's format/depth in renderTargets.ts, and the two can't drift apart.
 */
export async function create(deps: LayerCoreDeps<BodyFacts>): Promise<BodyRuntime> {
  const { device } = deps.ctx;
  const reversedZ = SLAB_REVERSED_Z[NEAR0]!;
  // Read once: pipelines are built here and never rebuilt, so no live listener.
  const horizonConstants = horizonLookupConstants(!isCoarsePointer());
  const earthRenderer = createEarthRenderer(device, {
    targetFormat: HDR_TARGET_FORMAT,
    depthFormat: FOREGROUND_DEPTH_FORMAT,
    reversedZ,
    horizonConstants,
  });
  const slabTargets = {
    targetFormat: HDR_TARGET_FORMAT,
    depthFormat: FOREGROUND_DEPTH_FORMAT,
    reversedZ,
  };
  const surfaceTileRenderer = createSurfaceTileRenderer(device, {
    ...slabTargets,
    horizonConstants,
  });
  const terrainPickMarkerRenderer = createTerrainPickMarkerRenderer(device, slabTargets);
  const texturedBodyRenderer = createTexturedBodyRenderer(device, {
    ...slabTargets,
    horizonConstants,
  });
  const planetRenderer = createPlanetRenderer(device, slabTargets);
  const ringRenderer = createRingRenderer(device, slabTargets);
  const cloudShellRenderer = createCloudShellRenderer(device, slabTargets);
  const atmosphereRenderer = createAtmosphereRenderer(device, {
    targetFormat: HDR_TARGET_FORMAT,
  });
  const bodyGlintRenderer = createStarPointRenderer(device, { targetFormat: HDR_TARGET_FORMAT });
  const renderers = {
    earthRenderer,
    surfaceTileRenderer,
    terrainPickMarkerRenderer,
    texturedBodyRenderer,
    planetRenderer,
    ringRenderer,
    cloudShellRenderer,
    atmosphereRenderer,
    bodyGlintRenderer,
  };
  return {
    ...renderers,
    textureSlots: createBodyTextureSlots(renderers),
    atlasSlot: createBodyTextureAtlasSlot(renderers),
    earthMeshSlot: createEarthMeshSlot(earthRenderer, deps.requestRender),
    // Free until a plan engages it: the stream allocates its atlases on the first `engage`.
    surfaceTiles: {
      stream: createSurfaceTileStream({ device, requestRender: deps.requestRender }),
      plan: IDLE_SURFACE_TILE_PLAN,
    },
    pickCodes: catalogPickCodes(BODY_SOURCE_ROWS, deps.pickCode),
    publish: deps.publish,
    // The trailing wake runs the frame that publishes a turned-away readout, so the
    // last state before the loop sleeps still reaches the panel.
    readoutGate: throttleWithTrailingCall(READOUT_INTERVAL_MS, deps.requestRender),
    debugPanelOpen: deps.debugPanelOpen,
    noTerrainShadows: () => deps.settings().surfaceTileDebug.overlays['terrain-no-shadows'],
    meshBodies: deps.meshBodies,
    terrainPickCursor: createTerrainPickCursor(
      deps.ctx.canvas,
      () => deps.settings().terrainPickMarker.enabled,
      deps.requestRender,
    ),
  };
}
