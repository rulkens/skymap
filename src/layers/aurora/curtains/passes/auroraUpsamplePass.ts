/** auroraUpsamplePass — adds the reduced-res `aurora` target into HDR, on the same gate
 *  as the march that fills it. */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { AuroraRuntime } from '../../@types/AuroraRuntime';
import { SCENE_EARTH } from '../../../../data/bodies/sceneEarth';
import { createUpsamplePass } from '../../../../services/engine/frame/passes/createUpsamplePass';
import { sceneBodyStates } from '../../../../services/engine/frame/sceneBodyStates';

export function auroraUpsamplePass(runtime: AuroraRuntime): ContentPass<'aurora'> {
  return createUpsamplePass<'aurora'>({
    name: 'aurora-upsample',
    sourceTargetId: 'aurora',
    fade: 'aurora',
    handleOf: () => runtime.upsample,
    enabled: (state, ctx) => sceneBodyStates(state, ctx).has(SCENE_EARTH.id),
  });
}
