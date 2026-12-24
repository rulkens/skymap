/**
 * sceneOccluderBodies: the per-frame set of bodies that can hide something behind
 * them, one entry per body presented as an OPAQUE SPHERE (every resolved body with
 * a ground `surface`, by `isBodyResolved`, the presentation sort's rule). "Drawn" would be wrong: a 1-3 px
 * planet is an additive glint and occludes nothing. `radiusM` is the INNER bound (an
 * occluder must under-occlude). Mesh bodies are deliberately NOT here: they occlude
 * trails through the sampled `foreground:0` depth, and a bounding sphere would
 * over-occlude.
 */

import type { PassState } from '../../../@types/engine/frame/PassState';
import type { FrameView } from '../../../@types/engine/frame/FrameView';
import type { BodySurface } from '../../../@types/scene/BodySurface';
import type { OccluderBody } from '../../../@types/scene/OccluderBody';
import type { Vec3 } from '../../../../packages/shared/src/@types/math/Vec3';
import { bodyApparentDiameterPx } from '../../../utils/scene/bodyApparentDiameterPx';
import { innerBoundRadiusM } from '../../../utils/occlusion/innerBoundRadiusM';
import { outerBoundRadiusM } from '../../../utils/occlusion/outerBoundRadiusM';
import { isBodyResolved } from '../../../utils/scene/isBodyResolved';
import { sceneBodyStates } from './sceneBodyStates';
import { SCENE_EARTH } from '../../../data/bodies/sceneEarth';
import { SCENE_EARTH_BODIES } from '../../../data/bodies/sceneEarthBodies';

export function sceneOccluderBodies(state: PassState, ctx: FrameView): readonly OccluderBody[] {
  const occluderOf = (positionMpc: Readonly<Vec3>, surface: BodySurface): OccluderBody => ({
    positionMpc,
    radiusM: innerBoundRadiusM(surface),
    outerRadiusM: outerBoundRadiusM(surface),
  });

  const occluders: OccluderBody[] = [];
  for (const positioned of ctx.snapshot.sceneBodies) {
    const { body, positionMpc } = positioned;
    if (body.id === SCENE_EARTH.id) continue; // its own loop below
    if ('surface' in body && isBodyResolved(positioned, ctx.drawCamPos, ctx.drawPxPerRad)) {
      occluders.push(occluderOf(positionMpc, body.surface));
    }
  }

  // Earth is sized by its inner bound: under 3 px its disc hides under a pixel of stroke.
  for (let i = 0; i < SCENE_EARTH_BODIES.length; i++) {
    const earthBody = SCENE_EARTH_BODIES[i]!;
    const earth = occluderOf(
      sceneBodyStates(state, ctx).get(earthBody.id)!.positionMpc,
      earthBody.surface,
    );
    const diameterPx = bodyApparentDiameterPx({
      positionMpc: earth.positionMpc,
      radiusM: earth.radiusM,
      camPosMpc: ctx.drawCamPos,
      pxPerRad: ctx.drawPxPerRad,
    });
    if (diameterPx >= earthBody.resolvePx) occluders.push(earth);
  }

  return occluders;
}
