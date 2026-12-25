import { drawDomeOcclusionResample } from '../../../gpu/renderers/domeResample/render/draw/drawDomeOcclusionResample';
import { passDef } from '../passDef';

/**
 * the five faces' occlusion masks resampled into
 * `dome-occlusion`, the one mask the dome's overlays read on the fisheye image.
 * Off when no face wrote its mask (the mask pass switched off in the DebugPanel), so it
 * never carries a stale layer forward; a reader then finds `dome-occlusion` unrendered
 * and draws unoccluded.
 */
export const domeOcclusionResamplePass = passDef({
  name: 'dome-occlusion-resample',

  drawRenderers: (state) => ({ dome: state.gpu.domeResampleRenderer }),

  enabled({ ctx, state }) {
    return (
      state.gpu.domeResampleRenderer !== null &&
      ctx.snapshot.renderedTargets.has('dome-cube-occlusion')
    );
  },

  draw({ pass, ctx, renderers: { dome } }) {
    drawDomeOcclusionResample(pass, dome, ctx.snapshot.renderTargets.viewOf('dome-cube-occlusion'));
  },
});
