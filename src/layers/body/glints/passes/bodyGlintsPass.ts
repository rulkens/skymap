import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { BodyRuntime } from '../../@types/BodyRuntime';
import type { FrameView } from '../../../../@types/engine/frame/FrameView';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { BodyGlintPick } from '../../../../@types/rendering/bodyPickRenderer/BodyGlintPick';
import { SCENE_PLANETS } from '../../../../data/bodies/scenePlanets';
import { packPickWord } from '../../../../data/selectionEncoding';
import { bodySceneBodyPartition } from '../../slabs/present/bodySceneBodyPartition';
import { sceneBodyStates } from '../../../../services/engine/frame/sceneBodyStates';
import { seedIndexOfBody } from '../../../../utils/picking/seedIndexOfBody';
import { glintBandClass } from '../present/glintBandClass';
import { bodyGlintBackdropFade } from '../../../../utils/scene/bodyGlintBackdropFade';
import { rebaseViewProj } from '../../../../utils/camera/projection/rebaseViewProj';
import { narrowMat4 } from '../../../../utils/math/narrowMat4';
import { bandValueOf } from '../../../../services/engine/presentation/bandValueOf';
import { bodyVisibility } from '../../visibility';
import { visibilityEntryOf } from '../../../../utils/visibility/visibilityEntryOf';
import { EARTH_ENTRY } from '../../sources/earth';
import { PLANET_ENTRY } from '../../sources/planet';
import { drawBodyGlintPoints } from '../../../../services/engine/frame/drawBodyGlintPoints';
import { passDef } from '../../../../services/engine/frame/passDef';
import { SCENE_EARTH } from '../../../../data/bodies/sceneEarth';
import { drawBodyPickPoints } from '../../../../services/gpu/renderers/bodies/render/draw/drawBodyPickPoints';

/** Picks follow the captions, so `pickEnabled` and `drawPick` read the caption's own band. */
function captionShown(ctx: FrameView, item: string): boolean {
  return bandValueOf(visibilityEntryOf(bodyVisibility, 'label:body'), item, ctx) > 0;
}

/**
 * the unresolved bodies of `sceneBodyPartition` as star points in the HDR target, each at the
 * apparent magnitude it has from the eye (`bodyGlintsOf`). `planetsPass` /
 * `texturedBodiesPass` draw the other branches of the SAME partition; `glintHandoffPass`
 * carries a resolved body's dot on while it fades. The `foreground:0` composite lands after
 * this row, so opaque bodies and the atmosphere paint over it. Body roster only: missions,
 * earthScenes and probe spheres have their own instances; black holes keep their own marker.
 */
export function bodyGlintsPass(runtime: BodyRuntime): ContentPass {
  return passDef({
    name: 'body-glints',
    drawRenderers: () => ({ bodyGlintRenderer: runtime.bodyGlintRenderer }),
    pickRenderers: (state) => ({ picks: state.gpu.bodyPickRenderer }),

    enabled({ ctx, state }) {
      // Opacity 0 means no render: disable rather than pack invisible points.
      if (bodyGlintBackdropFade(ctx.drawCamPos, sceneBodyStates(state, ctx)) <= 0) return false;
      return bodySceneBodyPartition(state, ctx, runtime).glints.length > 0;
    },

    // Wider than `enabled`: this pass also carries Earth's pick stamp (see
    // `drawPick`), so the row is admitted whenever the Earth caption invites a click
    // even with an empty `glints` branch. Past the backdrop dissolve with no caption,
    // every glint `drawPick` would stamp is skipped, so the row has nothing to pick.
    pickEnabled({ ctx, state }) {
      const backdropFade = bodyGlintBackdropFade(ctx.drawCamPos, sceneBodyStates(state, ctx));
      return (
        (backdropFade > 0 && bodySceneBodyPartition(state, ctx, runtime).glints.length > 0) ||
        captionShown(ctx, EARTH_ENTRY.id)
      );
    },

    draw({ pass, view, ctx, state, renderers: { bodyGlintRenderer } }) {
      const { glints } = bodySceneBodyPartition(state, ctx, runtime);
      drawBodyGlintPoints(pass, bodyGlintRenderer, glints, view, ctx, state);
    },

    // Stamps the `glints` partition into the NEAR0 pick pass as ONE instanced draw, so
    // a sub-pixel planet stays pickable. Each id carries the STABLE `SCENE_PLANETS`
    // index (the planet pick code `planetsPass` also stamps), not its partition
    // slot, which shifts as a body crosses its resolve size. Pick follows the
    // visible AFFORDANCE: while the caption band is above 0 that is the body's
    // label, so a dot too faint to see stays clickable there. Each point
    // carries a priority class (`glintBandClass`: 0 earth, 1 planet, 2 moon) that the
    // `'glint'` variant maps to a pick-depth band (`starPointPick.wesl`), so list
    // order carries no priority.
    drawPick({ pass, view, ctx, state, renderers: { picks: pickRenderer } }) {
      const { glints } = bodySceneBodyPartition(state, ctx, runtime);
      const states = sceneBodyStates(state, ctx);

      const camPos = view.camPos;
      // The same far-dissolve alpha `draw` folds in, hoisted (per-frame constant).
      const backdropFade = bodyGlintBackdropFade(camPos, states);
      const planetCaptionShown = captionShown(ctx, PLANET_ENTRY.id);
      const pickPoints: BodyGlintPick[] = [];

      // Earth is not in the partition (it rides `SCENE_EARTH`), so without this stamp the
      // Moon's 18 px footprint would own the area and steal the click. Class 0 is the
      // shallowest band (`lib/pickDepthBands.wesl`). Gated on the caption band, not
      // `earthPass.enabled`, which dies ten orders of magnitude earlier while the label
      // still shows; the stamp writes the SAME Earth pick code the sphere pick does.
      if (captionShown(ctx, EARTH_ENTRY.id)) {
        const earthPos = states.get(SCENE_EARTH.id)!.positionMpc;
        pickPoints.push({
          posRelCamMpc: [
            earthPos[0] - camPos[0],
            earthPos[1] - camPos[1],
            earthPos[2] - camPos[2],
          ] as Vec3,
          packedId: packPickWord(runtime.pickCodes.pickCodeOf('earth'), 0),
          bandClass: glintBandClass('earth'),
        });
      }

      for (const body of glints) {
        const seedIndex = seedIndexOfBody(body.id, SCENE_PLANETS);
        if (seedIndex < 0) continue; // a packed id from -1 would alias body 0.

        // Past the caption band no label invites the click, so a far-dissolved dot must not
        // claim a pick footprint.
        if (backdropFade <= 0 && !planetCaptionShown) continue;

        const positionMpc = states.get(body.id)!.positionMpc;
        pickPoints.push({
          posRelCamMpc: [
            positionMpc[0] - camPos[0],
            positionMpc[1] - camPos[1],
            positionMpc[2] - camPos[2],
          ] as Vec3,
          packedId: packPickWord(runtime.pickCodes.pickCodeOf('planet'), seedIndex),
          bandClass: glintBandClass(body.id),
        });
      }

      const rebasedVp = narrowMat4(rebaseViewProj(view.slab.vp, camPos));
      drawBodyPickPoints(pass, pickRenderer, {
        callKey: `glints-${view.slab.index}`,
        vp: rebasedVp,
        viewportPx: view.viewportPx,
        pxPerRad: ctx.drawPxPerRad,
        points: pickPoints,
        variant: 'glint',
      });
    },
  });
}
