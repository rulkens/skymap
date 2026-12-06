/**
 * The Layer's one asset row: the dust pyramid, loaded while the Layer is on and the camera inside
 * its band, released past either edge. It gates the Layer's fade, so nothing fades in before it.
 */

import type { AssetWiringRow } from '../../../../@types/loading/AssetWiringRow';
import type { InterstellarDustFieldId } from '../../@types/InterstellarDustFieldId';
import type { InterstellarDustRuntime } from '../../@types/InterstellarDustRuntime';
import type { VolumePyramidRequest } from '../../../../@types/data/volume/VolumePyramidRequest';
import { EDENHOFER_DUST_ENTRY } from '../../sources/edenhofer-dust';
import { DUST_BASE_LEVEL_BY_TIER } from '../data/dustBaseLevelByTier';

export function interstellarDustAssetRows(
  runtime: InterstellarDustRuntime,
): readonly AssetWiringRow<unknown, unknown, InterstellarDustFieldId>[] {
  return [
    {
      key: EDENHOFER_DUST_ENTRY.id,
      slot: runtime.volume,
      req: (tier): VolumePyramidRequest => ({
        binBaseName: EDENHOFER_DUST_ENTRY.binBaseName,
        baseLevel: DUST_BASE_LEVEL_BY_TIER[tier],
      }),
      demand: { near: { band: 'dust', edge: 'both', lead: 2, release: 4 } },
      priority: 87, // next free rung after asteroids (86)
      gates: 'interstellarDust',
    },
  ];
}
