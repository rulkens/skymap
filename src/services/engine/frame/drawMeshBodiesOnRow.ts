import type { Ready } from '../../../@types/rendering/Ready';
import type { MeshBodyDef } from '../../gpu/renderers/bodies/@types/MeshBodyDef';
import { NO_MESH_SHADOW_VALUES } from '../../gpu/renderers/bodies/data/noMeshShadowValues.constants';
import { drawMeshBody } from '../../gpu/renderers/bodies/render/draw/drawMeshBody';
import { meshShadowOf } from '../../gpu/renderers/bodies/utils/meshShadowOf';
import type { PassState } from '../../../@types/engine/frame/PassState';
import type { FrameView } from '../../../@types/engine/frame/FrameView';
import type { SlabView } from '../../../@types/engine/frame/SlabView';
import type { MeshPresentation } from '../../../@types/scene/MeshPresentation';
import type { MeshMaterialFactors } from '../../../@types/rendering/MeshMaterialFactors';
import { NEUTRAL_MESH_MATERIAL_FACTORS } from '../../../data/mesh/neutralMeshMaterialFactors';
import { NO_HORIZON_RECT } from '../../../data/gpu/horizonRects';
import { positionDriverOrNull } from '../../../data/bodies/positionDrivers';
import { RENDER_ORIGIN_MPC } from '../../../data/renderOrigin';
import { SCALE_UNITS } from '../../../data/scaleUnits';
import { SCENE_CELESTIAL_BODIES } from '../../../data/bodies/sceneCelestialBodies';
import { SOLAR_RADIUS_KM } from '../../../data/bodies/solarRadiusKm';
import { composeMeshMvp } from '../../../utils/camera/bodyCompose/composeMeshMvp';
import { sunDirLocal } from '../../../utils/camera/bodyCompose/sunDirLocal';
import { narrowMat4 } from '../../../utils/math/narrowMat4';
import { meshShadowLightFromLocal } from '../../../utils/meshBodies/meshShadowLightFromLocal';
import { normalize3 } from '../../../../packages/shared/src/utils/math/normalize3';
import { bodyStateInHostFrame } from '../../../utils/scene/bodyStateInHostFrame';
import { innerBoundRadiusM } from '../../../utils/occlusion/innerBoundRadiusM';
import { sinSunAngularRadius } from '../../../utils/occlusion/sinSunAngularRadius';
import { sunVisibleFraction } from '../../../utils/occlusion/sunVisibleFraction';
import { sceneBodyStates } from './sceneBodyStates';
import type { PositionedId } from '../../../@types/scene/PositionedId';

/**
 * drawMeshBodiesOnRow — the given bodies as lit triangle meshes in metres, on the row's host.
 * A mesh body with a slab-owning host owns NO row of its own: it rides the host's body-m row
 * the way `ringsPass` rides Saturn's. One that owns a row, or hangs off something rowless,
 * hosts itself; `meshBodySlabHostId` decides. Shared by every mesh pass, whichever Layer's.
 *
 * FRAME CONTRACT (`shaders/bodies/meshBody/io.wesl`): every direction the shader receives is in
 * the HOST's fixed axes, the frame `posM`/`rotM` land in, so `sunDirLocal` is fed the HOST's
 * orientation, not the body's own. A body standing on its row's host also reads the baked
 * terrain horizon at its anchor (`state.terrainHorizonAt`), one sample for the whole body.
 * Its own sun shadow layer, if it holds one (`encodeMeshShadows`), is re-based onto this draw's `rotM`.
 */
export function drawMeshBodiesOnRow(
  pass: GPURenderPassEncoder,
  meshes: Ready<MeshBodyDef>,
  view: SlabView,
  ctx: FrameView,
  state: PassState,
  bodies: readonly MeshPresentation[],
  material: MeshMaterialFactors = NEUTRAL_MESH_MATERIAL_FACTORS,
): void {
  const envBrdfLut = state.gpu.envBrdfLut;
  if (envBrdfLut === null || view.slab.frame.kind !== 'body-m' || bodies.length === 0) return;
  const hostId = view.slab.frame.hostId;
  const bodyStates = sceneBodyStates(state, ctx);
  const hostState = bodyStates.get(hostId);
  // The umbra is ground geometry, so the host comes from the CELESTIAL roster;
  // a hostless body misses (see below).
  const host = SCENE_CELESTIAL_BODIES.find((body) => body.id === hostId);
  if (hostState === undefined) return;
  // The SAME pose-provider closure `deriveSlabs` built this row's
  // `view.slab.vp` from — read, never re-derived.
  const hostPose = ctx.bodyPose(hostId);
  if (hostPose === null) return;
  const sunRadiusM = SOLAR_RADIUS_KM * SCALE_UNITS.KM_TO_M;
  const noMeshShadows = state.settings.debug.meshNoShadows;
  const tuning = state.settings.debug.meshShadowTuning;

  for (const body of bodies) {
    const bodyState = bodyStates.get(body.id)!;
    const { posM, rotM } = bodyStateInHostFrame(bodyState, hostState);
    // A self-hosted body casts no host shadow on itself, and `sunVisibleFraction`
    // returns NaN at zero separation. Unshadowed Sun instead.
    const umbraHost = hostId === body.id ? undefined : host;
    const sunVisible = umbraHost
      ? sunVisibleFraction({
          bodyPosMpc: bodyState.positionMpc,
          sunPosMpc: RENDER_ORIGIN_MPC,
          hostPosMpc: hostState.positionMpc,
          sunRadiusM,
          hostRadiusM: innerBoundRadiusM(umbraHost.surface),
        })
      : 1;
    const driver = positionDriverOrNull(body.id);
    // `posM` is already host body-fixed: its direction is the anchor the terrain is read under.
    const up = normalize3(posM);
    const horizon =
      driver?.kind === 'surfaceFixed' && driver.hostId === hostId
        ? state.terrainHorizonAt(driver.hostId, up)
        : null;
    const shadow = noMeshShadows ? null : meshShadowOf(state.meshShadows, body.id);
    drawMeshBody(
      pass,
      meshes,
      body.id,
      {
        // Narrow here, at the uniform write — the compose above is f64.
        mvp: narrowMat4(composeMeshMvp(view.slab.vp, posM, hostPose.eyeRelBodyM, rotM)),
        sunDirLocal: sunDirLocal(bodyState.positionMpc, RENDER_ORIGIN_MPC, hostState.orientation),
        sunVisibleFraction: sunVisible,
        model: rotM,
        camPosLocal: [
          hostPose.eyeRelBodyM[0] - posM[0],
          hostPose.eyeRelBodyM[1] - posM[1],
          hostPose.eyeRelBodyM[2] - posM[2],
        ],
        sinSunAngularRadius: sinSunAngularRadius(
          bodyState.positionMpc,
          RENDER_ORIGIN_MPC,
          sunRadiusM,
        ),
        ambient:
          state.settings.debug.meshAmbient + state.settings.debug.meshSelfBounce * sunVisible,
        metallicFactor: material.metallic,
        roughnessFactor: material.roughness,
        baseColorFactor: material.baseColor,
        horizonRect: horizon?.rect ?? NO_HORIZON_RECT,
        // Any unit vector off the ground: the shader skips the lookup on a zero rect.
        horizonUp: horizon === null ? [0, 0, 1] : up,
        horizonUv: horizon?.uv ?? [0, 0],
        ...(shadow
          ? {
              shadowSlot: shadow.slot,
              shadowNormalOffsetM: tuning.normalOffsetTexels * shadow.texelM,
              lightFromLocal: narrowMat4(meshShadowLightFromLocal(shadow.lightFromMesh, rotM)),
              shadowDepthBiasTexels: tuning.depthBiasTexels,
              shadowFilterRadiusTexels: tuning.filterRadiusTexels,
              shadowFilterSide: tuning.filterSide,
            }
          : NO_MESH_SHADOW_VALUES),
      },
      envBrdfLut,
      horizon?.atlas ?? null,
    );
  }
}
