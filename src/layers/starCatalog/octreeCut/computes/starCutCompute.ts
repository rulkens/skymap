/**
 * starCutCompute — the survey stars' octree cut, taken on the GPU from the inputs the Layer's
 * planner set this frame. A sky capture's own cut is not this row's: the first capture face to
 * draw submits it (`submitStarCaptureCut`).
 */

import type { ContentCompute } from '../../../../@types/engine/frame/ContentCompute';
import { defineContentCompute } from '../../../../services/engine/frame/defineContentCompute';
import type { StarCatalogRuntime } from '../../@types/StarCatalogRuntime';
import { encodeStarCut } from '../render/encode/encodeStarCut';

export function starCutCompute(runtime: StarCatalogRuntime): ContentCompute {
  return defineContentCompute({
    name: 'star-cut',
    scope: 'once',
    // The cut's kernels compile only once a catalog is committed and a cut planned.
    encodeRenderers: () => ({
      survey:
        runtime.frameCut.inputs !== null && runtime.renderer.resources.sources.size > 0
          ? runtime.renderer
          : null,
    }),
    encode(encoder, _ctx, _state, claimTimestampWrites, { survey }) {
      const { inputs, recut } = runtime.frameCut;
      if (inputs !== null) encodeStarCut(encoder, survey, inputs, recut, claimTimestampWrites);
    },
  });
}
