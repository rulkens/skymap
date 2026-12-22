import type { AssetWiringRow } from '../../../../@types/loading/AssetWiringRow';
import type { NearGate } from '../../../../@types/loading/NearGate';
import type { InterstellarDustAssetKey } from '../../@types/InterstellarDustAssetKey';
import type { InterstellarDustRuntime } from '../../@types/InterstellarDustRuntime';
import type { VolumePyramidRequest } from '../../../../@types/data/volume/VolumePyramidRequest';
import { EDENHOFER_DUST_ENTRY } from '../../sources/edenhofer-dust';
import { DUST_BASE_LEVEL_BY_TIER } from '../data/dustBaseLevelByTier.constants';

const NEAR: NearGate = { band: 'dust', edge: 'out', lead: 2, release: 4 };

/**
 * The Layer's asset rows: the dust pyramid, loaded while the Layer is on and the camera inside its
 * band, released past its outer edge, and the march's jitter mask under the same demand. The
 * pyramid gates the Layer's fade, so nothing fades in before it.
 */
export function interstellarDustAssetRows(
  runtime: InterstellarDustRuntime,
): readonly AssetWiringRow<unknown, unknown, InterstellarDustAssetKey>[] {
  return [
    {
      key: EDENHOFER_DUST_ENTRY.id,
      slot: runtime.volume,
      req: ({ tier }): VolumePyramidRequest => ({
        binBaseName: EDENHOFER_DUST_ENTRY.binBaseName,
        baseLevel: DUST_BASE_LEVEL_BY_TIER[tier],
      }),
      demand: { near: NEAR },
      priority: 87, // next free rung after asteroids (86)
      gates: 'interstellarDust',
    },
    {
      key: 'dust-jitter-mask',
      slot: runtime.jitterMaskSlot,
      req: () => undefined,
      demand: { shown: 'interstellarDust', near: NEAR },
      priority: 89, // 64 KB, the next free rung
    },
  ];
}
