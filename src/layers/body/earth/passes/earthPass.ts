/**
 * earthPass: Earth's `'body'`-slab content row, the base globe in `foreground:0`;
 * the detail patches over it are `surfaceTilesPass`. Earth's `body-m` row is itself
 * the visibility gate (culled at sub-pixel, absent past the foreground band), so
 * `enabled` checks only the host id. `drawEarth` writes ONE non-dynamic
 * uniform buffer, so draw at most once per frame. The globe is ALWAYS drawn, at the
 * datum's inner bound, so it cannot occlude relief and covers ground no resident
 * patch does yet.
 */

import { isBodyMapResident } from '../../textures/present/isBodyMapResident';
import { defineContentPass } from '../../../../services/engine/frame/defineContentPass';
import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { BodyRuntime } from '../../@types/BodyRuntime';
import { RENDER_ORIGIN_MPC } from '../../../../data/renderOrigin';
import { SCALE_UNITS } from '../../../../data/scaleUnits';
import { packPickWord } from '../../../../data/selectionEncoding';
import { composeBodySlabMvp } from '../../../../utils/camera/bodyCompose/composeBodySlabMvp';
import { bodySlabCamLocal } from '../../../../utils/camera/bodyCompose/bodySlabCamLocal';
import { innerBoundRadiusM } from '../../../../utils/occlusion/innerBoundRadiusM';
import { sunDirLocal } from '../../../../utils/camera/bodyCompose/sunDirLocal';
import { sunAngularRadiusRad } from '../../../../utils/camera/bodyCompose/sunAngularRadiusRad';
import { NO_HORIZON_RECT, WHOLE_GLOBE_HORIZON_RECT } from '../../../../data/gpu/horizonRects';
import { narrowMat4 } from '../../../../utils/math/narrowMat4';
import { drawEarth } from '../render/draw/drawEarth';
import { EARTH_SURFACE_PARAMS } from '../../surfaceTiles/format/data/earthSurfaceParams';
import { CLOUD_SHELL_PARAMS } from '../../clouds/data/cloudShellParams';
import { cloudDeckFade } from '../../clouds/present/cloudDeckFade';
import { bodyCameraDistanceMpc } from '../../slabs/present/bodyCameraDistanceMpc';
import { bodySlabFlooredPick } from '../../../../services/engine/helpers/bodySlabFlooredPick';
import { prepareBodySurfaceFrame } from '../../slabs/present/prepareBodySurfaceFrame';
import { viewFlipsWinding } from '../../../../utils/camera/viewRig/viewFlipsWinding';
import { drawBodyPickSphere } from '../../../../services/gpu/renderers/bodies/render/draw/drawBodyPickSphere';

export function earthPass(runtime: BodyRuntime): ContentPass {
  return defineContentPass({
    name: 'earth',

    drawRenderers: () => ({ earth: runtime.earthRenderer }),
    pickRenderers: (state) => ({ picks: state.gpu.bodyPickRenderer }),

    enabled(_state, _ctx, view) {
      return view.slab.frame.kind === 'body-m' && view.slab.frame.hostId === 'earth';
    },

    draw(pass, view, ctx, state, { earth }) {
      const prepared = prepareBodySurfaceFrame(state, ctx, view);
      if (prepared === null) return;
      const { body, bodyState: earthState, radiusM } = prepared;
      // The INNER bound (datum + reliefM[0], never positive), so a below-datum trench is never occluded by the globe.
      const baseGlobeRadiusM = innerBoundRadiusM(body.surface);
      const mvp = narrowMat4(
        composeBodySlabMvp(view.slab.vp, prepared.pose.eyeRelBodyM, baseGlobeRadiusM),
      );
      const camLocal = bodySlabCamLocal(prepared.pose.eyeRelBodyM, baseGlobeRadiusM);
      const radiusMpc = radiusM * SCALE_UNITS.M_TO_MPC;

      const sun = sunDirLocal(earthState.positionMpc, RENDER_ORIGIN_MPC, earthState.orientation);
      // The deck and the shadow it casts must dissolve together. Known gap: the fade
      // does not reach the night-side city-lights dimming (nightLights reads
      // cloudCoverageHere with no strength scalar).
      const cloudFade = cloudDeckFade(
        bodyCameraDistanceMpc(earthState.positionMpc, ctx.drawCamPos),
        radiusMpc,
      );
      const cloudShadowStrength = EARTH_SURFACE_PARAMS.cloudShadowStrength * cloudFade;

      drawEarth(
        pass,
        earth,
        {
          mvp,
          sunDirLocal: sun,
          roughnessBase: EARTH_SURFACE_PARAMS.roughnessBase,
          camPosLocal: camLocal,
          f0: EARTH_SURFACE_PARAMS.f0,
          sunIrradiance: EARTH_SURFACE_PARAMS.sunIrradiance,
          cloudShadowStrength,
          // The SAME shell cloudShellPass draws.
          cloudShellRadius: CLOUD_SHELL_PARAMS.radiusRatio,
          // Live user settings, not the WESL consts.
          ambientLight: state.settings.earth.ambientLight,
          oceanRoughness: state.settings.earth.oceanRoughness,
          sunAngularRadiusRad: sunAngularRadiusRad(earthState.positionMpc, RENDER_ORIGIN_MPC),
          horizonRect:
            isBodyMapResident(runtime, 'earth', 'horizon') &&
            !state.settings.surfaceTileDebug.overlays['terrain-no-shadows']
              ? WHOLE_GLOBE_HORIZON_RECT
              : NO_HORIZON_RECT,
        },
        viewFlipsWinding(ctx),
      );
    },

    // Earth is the sole body of 'earth' (seed index 0).
    drawPick(pass, view, ctx, state, { picks: pickRenderer }) {
      const prepared = prepareBodySurfaceFrame(state, ctx, view);
      if (prepared === null) return;
      const { pose, radiusM } = prepared;

      const { mvp, camPosLocal } = bodySlabFlooredPick(
        view.slab.vp,
        pose.eyeRelBodyM,
        radiusM,
        ctx.drawPxPerRad,
      );

      drawBodyPickSphere(pass, pickRenderer, {
        callKey: `${view.slab.index}-earth`,
        mvp,
        camPosLocal,
        packedId: packPickWord(runtime.pickCodes.pickCodeOf('earth'), 0),
      });
    },
  });
}
