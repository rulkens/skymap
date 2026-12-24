import type { ContentPass } from '../../../@types/engine/frame/ContentPass';
import type { StarPointRenderer } from '../../gpu/renderers/starPoints/@types/StarPointRenderer';
import { drawBodyGlintPoints } from './drawBodyGlintPoints';
import { passDef } from './passDef';
import { sceneBodyPartition } from './sceneBodyPartition';
import { sceneBodyStates } from './sceneBodyStates';
import { bodyGlintBackdropFade } from '../../../utils/scene/bodyGlintBackdropFade';

/**
 * glintsPassOver — the sub-pixel bodies of one roster as star points through the owner's own renderer instance,
 * on `bodyGlintsPass`'s terms: the same magnitude, far dissolve and NEAR0 step. No
 * `drawPick`: glints stay unpicked.
 */
export function glintsPassOver(
  name: string,
  roster: ReadonlySet<string>,
  renderer: StarPointRenderer,
): ContentPass {
  return passDef({
    name,

    drawRenderers: () => ({ renderer }),

    enabled({ ctx, state }) {
      if (bodyGlintBackdropFade(ctx.drawCamPos, sceneBodyStates(state, ctx)) <= 0) return false;
      return sceneBodyPartition(state, ctx, roster, () => false).glints.length > 0;
    },

    draw({ pass, view, ctx, state, renderers: { renderer } }) {
      const { glints } = sceneBodyPartition(state, ctx, roster, () => false);
      drawBodyGlintPoints(pass, renderer, glints, view, ctx, state);
    },
  });
}
