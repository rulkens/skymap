import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { AuroraRuntime } from '../../@types/AuroraRuntime';
import { createUpsamplePass } from '../../../../services/engine/frame/passes/createUpsamplePass';
import { deriveAuroraLiveness } from '../present/deriveAuroraLiveness';

/** Adds the reduced-res `aurora` target into HDR, when the march that fills it runs. */
export function auroraUpsamplePass(runtime: AuroraRuntime): ContentPass<'aurora'> {
  return createUpsamplePass<'aurora'>({
    name: 'aurora-upsample',
    sourceTargetId: 'aurora',
    fade: 'aurora',
    handleOf: () => runtime.upsample,
    enabled: ({ state, ctx }) => deriveAuroraLiveness(runtime, state, ctx),
  });
}
