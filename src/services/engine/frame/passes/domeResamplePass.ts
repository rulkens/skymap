import { drawDomeResample } from '../../../gpu/renderers/domeResample/render/draw/drawDomeResample';
import { passDef } from '../passDef';

/**
 * the fisheye resample of `dome-cube`'s five faces into
 * `hdr`, once per frame. Only `DOME_RESAMPLE` (the dome rig's program)
 * rosters this, and `dome-cube` is allocated exactly then.
 */
export const domeResamplePass = passDef({
  name: 'dome-resample',

  drawRenderers: (state) => ({ dome: state.gpu.domeResampleRenderer }),

  enabled({ state }) {
    return state.gpu.domeResampleRenderer !== null;
  },

  draw({ pass, ctx, renderers: { dome } }) {
    drawDomeResample(pass, dome, ctx.snapshot.renderTargets.viewOf('dome-cube'));
  },
});
