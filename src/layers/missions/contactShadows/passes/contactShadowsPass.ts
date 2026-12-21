/**
 * contactShadowsPass — each seated craft's baked contact shadow (the rovers), projected
 * as a box decal onto whatever the row's depth holds (the terrain). It reads
 * the depth its step declared (`view.sampledDepth`), and only when its OWN row
 * wrote it — a `{ sample }` step's passes never see a stranger's terrain.
 * Poses as in `drawMeshBodiesOnRow`.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import { MESH_ASSETS } from '../../../../data/bodies/meshAssets.generated';
import { composeContactDecalMatrices } from '../utils/composeContactDecalMatrices';
import { narrowMat4 } from '../../../../utils/math/narrowMat4';
import { defineContentPass } from '../../../../services/engine/frame/defineContentPass';
import { drawMeshContactShadow } from '../../../../services/gpu/renderers/bodies/render/draw/drawMeshContactShadow';
import { bodyStateInHostFrame } from '../../../../utils/scene/bodyStateInHostFrame';
import { drawableMeshBodies } from '../../../../services/engine/frame/drawableMeshBodies';
import { sceneBodyStates } from '../../../../services/engine/frame/sceneBodyStates';
import { MISSION_CRAFT_IDS } from '../../craft/present/missionCraftIds';

export const contactShadowsPass: ContentPass = defineContentPass({
  name: 'contact-shadows',
  drawRenderers: (state) => ({ meshes: state.gpu.meshBodyRenderer }),

  // Gates on the step's own row before the mesh scan: a `{ sample }` step
  // that runs before anything has cleared its source, or that samples a
  // DIFFERENT row than the one it draws, must not project onto stale or
  // unrelated depth.
  enabled(state, ctx, view) {
    if (view.sampledDepth?.row !== view.slab) return false;
    if (view.slab.frame.kind !== 'body-m') return false;
    return drawableMeshBodies(state, ctx, view.slab.frame.hostId, MISSION_CRAFT_IDS).some(
      (body) => MESH_ASSETS[body.meshKey]?.contactDecal !== undefined,
    );
  },

  draw(pass, view, ctx, state, { meshes }) {
    if (view.slab.frame.kind !== 'body-m') return;
    const hostId = view.slab.frame.hostId;
    const bodyStates = sceneBodyStates(state, ctx);
    const hostState = bodyStates.get(hostId);
    if (hostState === undefined) return;
    const hostPose = ctx.bodyPose(hostId);
    if (hostPose === null) return;
    const depthView = view.sampledDepth!.view;

    for (const body of drawableMeshBodies(state, ctx, hostId, MISSION_CRAFT_IDS)) {
      const decal = MESH_ASSETS[body.meshKey]?.contactDecal;
      if (decal === undefined) continue;
      const { posM, rotM } = bodyStateInHostFrame(bodyStates.get(body.id)!, hostState);
      const { boxToClip, clipToBox } = composeContactDecalMatrices(
        view.slab.vp,
        posM,
        hostPose.eyeRelBodyM,
        rotM,
        decal,
      );
      drawMeshContactShadow(
        pass,
        meshes,
        body.id,
        { boxToClip: narrowMat4(boxToClip), clipToBox: narrowMat4(clipToBox) },
        depthView,
      );
    }
  },
});
