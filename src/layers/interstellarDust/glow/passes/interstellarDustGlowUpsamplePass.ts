/** interstellarDustGlowUpsamplePass — adds the half-res `dust-glow` row into HDR. Gates on the plain
 *  liveness, never the plan's `draw`: the retained row holds the converged mean while the march rests. */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { InterstellarDustRuntime } from '../../@types/InterstellarDustRuntime';
import { createUpsamplePass } from '../../../../services/engine/frame/passes/createUpsamplePass';
import { deriveDustGlowLiveness } from '../present/deriveDustGlowLiveness';

export function interstellarDustGlowUpsamplePass(
  runtime: InterstellarDustRuntime,
): ContentPass<'interstellarDust'> {
  return createUpsamplePass<'interstellarDust'>({
    name: 'interstellar-dust-glow-upsample',
    sourceTargetId: 'dust-glow',
    fade: 'interstellarDust',
    handleOf: () => runtime.glow.upsample,
    enabled: (state, ctx, fade) => deriveDustGlowLiveness(runtime, state, ctx, fade) !== null,
  });
}
