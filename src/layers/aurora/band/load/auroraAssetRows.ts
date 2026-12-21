/**
 * The Layer's one asset row: the baked band, wanted while the aurora is shown and the camera is
 * within reach of Earth, so a session that never comes near pays nothing for it. Its request is
 * the bake's parameters as the settings hold them, so a change there re-bakes it.
 */

import type { AssetWiringRow } from '../../../../@types/loading/AssetWiringRow';
import type { AuroraAssetKey } from '../../@types/AuroraAssetKey';
import type { AuroraRuntime } from '../../@types/AuroraRuntime';

export function auroraAssetRows(
  runtime: AuroraRuntime,
): readonly AssetWiringRow<unknown, unknown, AuroraAssetKey>[] {
  return [
    {
      key: 'auroraBand',
      slot: runtime.bandSlot,
      req: runtime.bandParams,
      demand: { near: { band: 'nearEarth', edge: 'out', lead: 1.5, release: 4 } },
      priority: 87, // next free rung after asteroids (86)
      gates: 'aurora',
    },
  ];
}
