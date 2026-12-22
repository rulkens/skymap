import type { AssetWiringRow } from '../../../../@types/loading/AssetWiringRow';
import type { BlackHolesAssetKey } from '../../@types/BlackHolesAssetKey';
import type { BlackHolesRuntime } from '../../@types/BlackHolesRuntime';

/**
 * The Layer's one asset row, the deflection LUT. It loads at boot, off the main thread, long
 * before the camera is near enough for the lens pass to draw; the pass stays off until it commits.
 */
export function blackHolesAssetRows(
  runtime: BlackHolesRuntime,
): readonly AssetWiringRow<unknown, unknown, BlackHolesAssetKey>[] {
  return [
    {
      key: 'blackHoleLut',
      slot: runtime.lutSlot,
      req: () => undefined,
      demand: 'always', // the Layer has no show switch (only a label entry), so nothing narrower to follow
      // Behind the catalogs: the lens never shows at boot, and each worker cold start holds a queue slot.
      priority: 91, // after the galaxy catalog (90); the dust volume holds 88
      // No `gates`: the LUT is shared by every hole, not one item's whole drawn data.
    },
  ];
}
