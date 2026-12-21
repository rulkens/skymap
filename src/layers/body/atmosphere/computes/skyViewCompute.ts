/**
 * skyViewCompute — the body Layer's `sky-view` row. Its first statement resizes the
 * sky-view LUT to the data tier, before any gate: this row is the frame's first reader
 * of the LUT, so a tier change lands before the bake writes it and the shell samples it.
 */

import type { ContentCompute } from '../../../../@types/engine/frame/ContentCompute';
import { defineContentCompute } from '../../../../services/engine/frame/defineContentCompute';
import type { BodyRuntime } from '../../@types/BodyRuntime';
import { SKY_VIEW_LUT_SIZE_BY_TIER } from '../data/skyViewLutSizeByTier';
import { encodeAtmosphereSkyView } from '../render/encode/encodeAtmosphereSkyView';
import { resizeSkyViewLuts } from '../utils/bundle/resizeSkyViewLuts';

export function skyViewCompute(runtime: BodyRuntime): ContentCompute {
  return defineContentCompute({
    name: 'sky-view',
    scope: 'once',
    encodeRenderers: () => ({ atmosphere: runtime.atmosphereRenderer }),
    encode(encoder, ctx, state, claimTimestampWrites, { atmosphere }) {
      resizeSkyViewLuts(atmosphere, SKY_VIEW_LUT_SIZE_BY_TIER[state.tier]);
      encodeAtmosphereSkyView(encoder, atmosphere, ctx, state, claimTimestampWrites);
    },
  });
}
