/**
 * create — the body renderers, then the texture slots whose commits write them, then the
 * surface-tile stream. Every sphere-body renderer draws into the `foreground:0`
 * render-target row, so its pipeline formats share HDR_TARGET_FORMAT/FOREGROUND_DEPTH_FORMAT
 * with that row's format/depth in renderTargets.ts, and the two can't drift apart.
 */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { BodyRuntime } from './@types/BodyRuntime';
import type { BodyFacts } from './@types/BodyFacts';
import { HDR_TARGET_FORMAT, FOREGROUND_DEPTH_FORMAT } from '../../data/renderTargetFormats';
import { SURFACE_TILE_MESH_RESOLUTION } from './surfaceTiles/format/data/surfaceTileParams';
import { SLAB_REVERSED_Z, NEAR0 } from '../../services/engine/frame/slabs';
import { createBodyGlintRenderer } from '../../services/gpu/renderers/bodies/bodyGlintRenderer';
import { createEarthRenderer } from './earth/render/earthRenderer';
import { createSurfaceTileRenderer } from './surfaceTiles/patch/render/surfaceTileRenderer';
import { createTerrainPickMarkerRenderer } from './terrainPick/render/terrainPickMarkerRenderer';
import { createTerrainPickCursor } from './terrainPick/subsystems/terrainPickCursor';
import { createTexturedBodyRenderer } from './spheres/render/texturedBodyRenderer';
import { createPlanetRenderer } from './spheres/render/planetRenderer';
import { createRingRenderer } from './rings/render/ringRenderer';
import { createCloudShellRenderer } from './clouds/render/cloudShellRenderer';
import { createAtmosphereRenderer } from './atmosphere/render/atmosphereRenderer';
import { bakeAtmosphereLuts } from './atmosphere/render/jobs/bakeAtmosphereLuts';
import { createBodyTextureSlots } from './textures/load/bodyTextureSlots';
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
  const surfaceTileRenderer = createSurfaceTileRenderer(
    device,
    HDR_TARGET_FORMAT,
    FOREGROUND_DEPTH_FORMAT,
    reversedZ,
    SURFACE_TILE_MESH_RESOLUTION,
    horizonConstants,
  );
  const terrainPickMarkerRenderer = createTerrainPickMarkerRenderer(
    device,
    HDR_TARGET_FORMAT,
    FOREGROUND_DEPTH_FORMAT,
    reversedZ,
  );
  const texturedBodyRenderer = createTexturedBodyRenderer(
    device,
    HDR_TARGET_FORMAT,
    FOREGROUND_DEPTH_FORMAT,
    reversedZ,
    horizonConstants,
  );
  const planetRenderer = createPlanetRenderer(
    device,
    HDR_TARGET_FORMAT,
    FOREGROUND_DEPTH_FORMAT,
    reversedZ,
  );
  const ringRenderer = createRingRenderer(
    device,
    HDR_TARGET_FORMAT,
    FOREGROUND_DEPTH_FORMAT,
    reversedZ,
  );
  const cloudShellRenderer = createCloudShellRenderer(
    device,
    HDR_TARGET_FORMAT,
    FOREGROUND_DEPTH_FORMAT,
    reversedZ,
  );
  // Awaited at create: the atmosphere's startup LUT bake runs here.
  const atmosphereRenderer = createAtmosphereRenderer(device, {
    targetFormat: HDR_TARGET_FORMAT,
  });
  await bakeAtmosphereLuts(atmosphereRenderer);
  const bodyGlintRenderer = createBodyGlintRenderer(device, HDR_TARGET_FORMAT);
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
