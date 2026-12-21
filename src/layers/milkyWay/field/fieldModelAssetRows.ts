import type { AssetWiringRow } from '../../../@types/loading/AssetWiringRow';
import type { MilkyWayAssetKey } from '../@types/MilkyWayAssetKey';
import type { MilkyWayRuntime } from '../@types/MilkyWayRuntime';

/**
 * The field model's one asset row. It loads once the camera is far enough from the Sun for the
 * disk to start fading in (the `approachSun` edge, with lead), so a sky that never leaves the
 * Solar System never builds it; `gates` holds the disk at fade 0 until the model commits. The
 * request is the mixture input for the dust setting, one stable object per value: an unchanged
 * frame never reloads and a dust toggle reloads in place.
 */
export function fieldModelAssetRows(
  runtime: MilkyWayRuntime,
): readonly AssetWiringRow<unknown, unknown, MilkyWayAssetKey>[] {
  return [
    {
      key: 'milkyWayFieldModel',
      slot: runtime.fieldModelSlot,
      req: ({ settings }) => runtime.fieldInputFor(settings.milkyWay.field.dust),
      demand: { near: { band: 'approachSun', edge: 'in', lead: 1.5, release: 2.5 } },
      priority: 87, // next free rung after asteroids (86)
      gates: 'milkyWayDisk',
    },
  ];
}
