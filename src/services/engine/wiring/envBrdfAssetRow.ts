import type { EngineGpuHandles } from '../../../@types/engine/handles/EngineGpuHandles';
import type { AssetWiringRow } from '../../../@types/loading/AssetWiringRow';
import type { EnvBrdfTable } from '../../../@types/rendering/EnvBrdfTable';
import { createAssetSlot } from '../../../../packages/shared/src/services/loading/AssetSlot';
import { setEnvBrdf } from '../../gpu/renderers/bodies/render/jobs/setEnvBrdf';
import { clearEnvBrdf } from '../../gpu/renderers/bodies/utils/clearEnvBrdf';
import { envBrdfFetcher } from '../../loading/fetchers/envBrdfFetcher';

/**
 * Core's asset row for the environment BRDF, which belongs to core's one mesh renderer: the
 * slot commits the table into it, and no mesh body draws before that. The renderer is re-read
 * at call time, like the `meshBodies` sink. Always demanded and ranked ahead of every Layer row
 * (theirs start at 0), so it is fetched first.
 */
export function envBrdfAssetRow(
  gpu: Pick<EngineGpuHandles, 'meshBodyRenderer'>,
): AssetWiringRow<EnvBrdfTable, void> {
  return {
    key: 'env-brdf',
    slot: createAssetSlot<EnvBrdfTable, void>({
      name: 'env-brdf',
      fetch: envBrdfFetcher,
      commit: async (table) => {
        if (gpu.meshBodyRenderer) await setEnvBrdf(gpu.meshBodyRenderer, table);
      },
      onRelease: () => {
        if (gpu.meshBodyRenderer) clearEnvBrdf(gpu.meshBodyRenderer);
      },
    }),
    req: () => undefined,
    demand: 'always',
    priority: -1,
  };
}
