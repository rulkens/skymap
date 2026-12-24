import type { PassState } from '../../../@types/engine/frame/PassState';
import type { FrameView } from '../../../@types/engine/frame/FrameView';
import type { SlabView } from '../../../@types/engine/frame/SlabView';
import type { PlanetBody } from '../../../@types/scene/PlanetBody';
import type { MeshBody } from '../../../@types/scene/MeshBody';
import type { EarthBody } from '../../../@types/scene/EarthBody';
import type { StarPointDef } from '../../gpu/renderers/starPoints/@types/StarPointDef';
import type { Ready } from '../../../@types/rendering/Ready';
import { drawStarPoints } from '../../gpu/renderers/starPoints/render/draw/drawStarPoints';
import { starAppearance } from '../../../utils/photometry/starAppearance';
import { bodyGlintBackdropFade } from '../../../utils/scene/bodyGlintBackdropFade';
import { bodyGlintsOf } from '../../../utils/scene/bodyGlintsOf';
import { rebaseViewProj } from '../../../utils/camera/projection/rebaseViewProj';
import { narrowMat4 } from '../../../utils/math/narrowMat4';
import { sceneBodyStates } from './sceneBodyStates';

/**
 * drawBodyGlintPoints — `bodies`' dots through a star-point renderer, at the stars' own size
 * and exposure. One home for every glint row, so none can drift from the stars.
 */
export function drawBodyGlintPoints(
  pass: GPURenderPassEncoder,
  renderer: Ready<StarPointDef>,
  bodies: readonly (PlanetBody | MeshBody | EarthBody)[],
  view: SlabView,
  ctx: FrameView,
  state: PassState,
): void {
  const states = sceneBodyStates(state, ctx);
  const camPos = view.camPos;
  const { sizePx, brightness } = starAppearance(state.settings.starCatalogs, camPos);
  const points = bodyGlintsOf(bodies, {
    states,
    camPosMpc: camPos,
    pxPerRad: ctx.drawPxPerRad,
    backdropFade: bodyGlintBackdropFade(camPos, states),
    sizePx,
  });
  if (points.length === 0) return;
  drawStarPoints(pass, renderer, points, {
    // The slab's f64 `vp`, rebased to pair with the camera-relative positions.
    viewProj: narrowMat4(rebaseViewProj(view.slab.vp, camPos)),
    viewportPx: view.viewportPx,
    sizePx,
    brightness,
    pxPerRad: ctx.drawPxPerRad,
    viewSlot: ctx.viewSlot,
  });
}
