/**
 * eyeMeshesPass — the eye on Earth's body-m row. Once the eye slot has committed, the photoreal
 * renderer draws it; until then (and after a release) core's lit stand-in sphere does, through
 * the one mesh handle. Both gate on the stand-in's residency (`meshBodiesPassOver`), so the
 * glint-to-mesh handover is one rule. Unpicked: deep links reach it.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import { meshBodiesPassOver } from '../../../../services/engine/frame/meshBodiesPassOver';
import { drawableMeshBodies } from '../../../../services/engine/frame/drawableMeshBodies';
import { sceneBodyStates } from '../../../../services/engine/frame/sceneBodyStates';
import { bodyStateInHostFrame } from '../../../../utils/scene/bodyStateInHostFrame';
import type { EyeRuntime } from '../../@types/EyeRuntime';
import { EYE_ROSTER } from '../data/eyeRoster';
import { eyeViewOf } from '../utils/eyeViewOf';

export function eyeMeshesPass(runtime: EyeRuntime): ContentPass {
  const standIn = meshBodiesPassOver('eye-meshes', EYE_ROSTER, () => null);
  return {
    ...standIn,

    draw(pass, view, ctx, state, ...fade) {
      const renderer = runtime.eye.renderer();
      if (!renderer || view.slab.frame.kind !== 'body-m') {
        standIn.draw(pass, view, ctx, state, ...fade);
        return;
      }
      const hostId = view.slab.frame.hostId;
      const [body] = drawableMeshBodies(state, ctx, hostId, EYE_ROSTER);
      const states = sceneBodyStates(state, ctx);
      const hostState = states.get(hostId);
      const bodyState = body && states.get(body.id);
      const hostPose = ctx.bodyPose(hostId);
      if (!hostState || !bodyState || !hostPose) return;
      const { posM, rotM } = bodyStateInHostFrame(bodyState, hostState);
      renderer.draw(pass, eyeViewOf(view.slab.vp, posM, hostPose.eyeRelBodyM, rotM));
    },
  };
}
