/**
 * surfaceTilesPass: the resident virtual-texture detail patches over the base globe
 * `earthPass` stamps, into the same `foreground:0` target. Its own row so the patches
 * get a render toggle and GPU timing slot, and "tiles after the globe" is a named
 * line in `FRAME_ORDER`; both rows read the SAME `prepareBodySurfaceFrame` memo. An
 * empty cut or unengaged atlas is the ordinary pre-residency picture: `enabled`
 * returns false and the globe covers the cap. The engaged body's
 * `SURFACE_TILE_REGISTRY` row picks the shading; effect maps come from Earth's map layers, the
 * site bodies' sun shadows from core's mesh body renderer.
 */

import { bodyMapView } from '../../../../../services/gpu/resources/bodyMapView';
import type { ContentPass } from '../../../../../@types/engine/frame/ContentPass';
import type { BodyRuntime } from '../../../@types/BodyRuntime';
import type { BodyTextureId } from '../../../../../@types/data/BodyTextureId';
import type { SurfaceEffect } from '../../format/@types/SurfaceEffect';
import type { SurfaceEffectInputs } from '../@types/SurfaceEffectInputs';
import { SCALE_UNITS } from '../../../../../data/scaleUnits';
import { RENDER_ORIGIN_MPC } from '../../../../../data/renderOrigin';
import { BODY_AMBIENT_LIGHT } from '../../../../../data/bodies/bodyAmbientLight';
import { EARTH_SURFACE_PARAMS } from '../../format/data/earthSurfaceParams';
import { CLOUD_SHELL_PARAMS } from '../../../clouds/data/cloudShellParams';
import { bodyCameraDistanceMpc } from '../../../slabs/present/bodyCameraDistanceMpc';
import { cloudDeckFade } from '../../../clouds/present/cloudDeckFade';
import { sunDirLocal } from '../../../../../utils/camera/bodyCompose/sunDirLocal';
import { sunAngularRadiusRad } from '../../../../../utils/camera/bodyCompose/sunAngularRadiusRad';
import { isTexturedBodyKey } from '../../../textures/present/isTexturedBodyKey';
import { prepareBodySurfaceFrame } from '../../../slabs/present/prepareBodySurfaceFrame';
import { surfaceTileSpecOf } from '../../format/utils/surfaceTileSpecOf';
import { defineContentPass } from '../../../../../services/engine/frame/defineContentPass';
import { meshShadowMapView } from '../../../../../services/gpu/renderers/bodies/utils/meshShadowMapView';
import { ensureMeshShadowMap } from '../../../../../services/gpu/renderers/bodies/utils/ensureMeshShadowMap';
import { meshGroundCasters } from '../../../../../services/gpu/renderers/bodies/utils/meshGroundCasters';
import { drawSurfaceTiles } from '../render/draw/drawSurfaceTiles';
import { viewFlipsWinding } from '../../../../../utils/camera/viewRig/viewFlipsWinding';

export function surfaceTilesPass(runtime: BodyRuntime): ContentPass {
  return defineContentPass({
    name: 'surface-tiles',

    drawRenderers: () => ({ surfaceTiles: runtime.surfaceTileRenderer }),

    enabled(_state, ctx, view) {
      if (view.slab.frame.kind !== 'body-m') return false;
      const hostId = view.slab.frame.hostId;
      const spec = surfaceTileSpecOf(hostId);
      if (spec === null) return false;
      const tiles = runtime.surfaceTiles;
      // Every vertex position reads the height atlas, so a cut without it is garbage.
      return (
        tiles.plan.cut.length > 0 &&
        tiles.stream.getAtlasView('albedo') !== null &&
        tiles.stream.getAtlasView('height') !== null
      );
    },

    draw(pass, view, ctx, state, { surfaceTiles: surfaceTileRenderer }) {
      const surfaceTiles = runtime.surfaceTiles;
      if (view.slab.frame.kind !== 'body-m') return;
      const hostId = view.slab.frame.hostId;
      const spec = surfaceTileSpecOf(hostId);
      if (spec === null) return;
      const earthMaps = runtime.earthRenderer.resources.maps;

      const prepared = prepareBodySurfaceFrame(state, ctx, view);
      if (prepared === null) return;
      const { bodyState, pose, radiusM } = prepared;

      const sun = sunDirLocal(bodyState.positionMpc, RENDER_ORIGIN_MPC, bodyState.orientation);
      const has = (effect: SurfaceEffect) => spec.effects.includes(effect);
      const effectInputs: SurfaceEffectInputs = {
        ...(has('materialMap') && {
          materialMap: {
            view: bodyMapView(earthMaps, 'material'),
            oceanRoughness: state.settings.earth.oceanRoughness,
          },
        }),
        ...(has('nightLights') && {
          nightLights: {
            view: bodyMapView(earthMaps, 'night'),
          },
        }),
        ...(has('cloudShadows') && {
          cloudShadows: {
            view: bodyMapView(earthMaps, 'clouds'),
            // The shadow on a patch and on the base globe dissolve together.
            strength:
              EARTH_SURFACE_PARAMS.cloudShadowStrength *
              cloudDeckFade(
                bodyCameraDistanceMpc(bodyState.positionMpc, ctx.drawCamPos),
                radiusM * SCALE_UNITS.M_TO_MPC,
              ),
            // The SAME shell cloudShellPass draws.
            shellRadius: CLOUD_SHELL_PARAMS.radiusRatio,
          },
        }),
      };

      // Albedo and height are guaranteed by `enabled`. A product with no lane leaves every
      // rect zero-scale, so its stand-in is bound but never read.
      const albedoView = surfaceTiles.stream.getAtlasView('albedo')!;
      const atlasViews = {
        albedo: albedoView,
        height: surfaceTiles.stream.getAtlasView('height')!,
        night:
          surfaceTiles.stream.getAtlasView('night') ?? effectInputs.nightLights?.view ?? albedoView,
        horizon:
          surfaceTiles.stream.getAtlasView('horizon') ??
          surfaceTileRenderer.resources.horizonStandIn.createView(),
      };
      const noShadows = state.settings.surfaceTileDebug.overlays['terrain-no-shadows'];
      const meshBodies = state.gpu.meshBodyRenderer;
      drawSurfaceTiles(pass, surfaceTileRenderer, {
        tiles: surfaceTiles.plan.cut,
        // Already eye-relative (body-m rows build vp about the eye): no rebase.
        vp: view.vp,
        mirrored: viewFlipsWinding(ctx),
        eyeRelBodyM: pose.eyeRelBodyM,
        radiusM,
        sunDirLocal: sun,
        sunAngularRadiusRad: sunAngularRadiusRad(bodyState.positionMpc, RENDER_ORIGIN_MPC),
        effects: spec.effects,
        effectInputs,
        shading: spec.shading,
        // Earth's floor is its live slider; any other body matches its textured globe.
        ambientLight: isTexturedBodyKey(view.slab.frame.hostId as BodyTextureId)
          ? BODY_AMBIENT_LIGHT
          : state.settings.earth.ambientLight,
        debugLodOverlay: state.settings.surfaceTileDebug.overlays['surface-lod-overlay'],
        noDisplacement: state.settings.surfaceTileDebug.overlays['terrain-no-displacement'],
        noSkirts: state.settings.surfaceTileDebug.overlays['terrain-no-skirts'],
        noShadows,
        // Either toggle takes the rover's shadow off the ground.
        meshShadows:
          meshBodies === null || noShadows || state.settings.debug.meshNoShadows
            ? null
            : {
                view: meshShadowMapView(ensureMeshShadowMap(meshBodies)),
                casters: meshGroundCasters(state.meshShadows, hostId, pose.eyeRelBodyM),
                tuning: state.settings.debug.meshShadowTuning,
              },
        atlasViews,
      });
    },
  });
}
