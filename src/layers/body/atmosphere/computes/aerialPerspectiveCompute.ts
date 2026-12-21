/**
 * aerialPerspectiveCompute — the `aerial-perspective` row. `scope: 'perView'`: the
 * froxel volume and shell uniform are one per body, but each view is its own submit,
 * so view N's bake lands before view N's apply and after view N−1's.
 */

import type { ContentCompute } from '../../../../@types/engine/frame/ContentCompute';
import { computeDef } from '../../../../services/engine/frame/computeDef';
import type { BodyRuntime } from '../../@types/BodyRuntime';
import { encodeAtmosphereAerialPerspective } from '../render/encode/encodeAtmosphereAerialPerspective';

export function aerialPerspectiveCompute(runtime: BodyRuntime): ContentCompute {
  return computeDef({
    name: 'aerial-perspective',
    scope: 'perView',
    encodeRenderers: () => ({ atmosphere: runtime.atmosphereRenderer }),
    encode: (encoder, ctx, state, claimTimestampWrites, { atmosphere }) =>
      encodeAtmosphereAerialPerspective(encoder, atmosphere, ctx, state, claimTimestampWrites),
  });
}
