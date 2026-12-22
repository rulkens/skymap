import type { AssetWiringRow } from '../../../../@types/loading/AssetWiringRow';
import type { AuroraAssetKey } from '../../@types/AuroraAssetKey';
import type { NearGate } from '../../../../@types/loading/NearGate';
import type { AuroraRuntime } from '../../@types/AuroraRuntime';

const NEAR: NearGate = { band: 'nearEarth', edge: 'out', lead: 1.5, release: 4 };

/**
 * The Layer's asset rows, both wanted while the aurora is shown and the camera is within reach of
 * Earth, so a session that never comes near pays nothing for them. The band's request is the
 * bake's parameters as the settings hold them, so a change there re-bakes it; the jitter mask is
 * a row of its own and no companion, which would hand it that request and reload it with the band.
 */
export function auroraAssetRows(
  runtime: AuroraRuntime,
): readonly AssetWiringRow<unknown, unknown, AuroraAssetKey>[] {
  return [
    {
      key: 'aurora-band',
      slot: runtime.bandSlot,
      req: runtime.bandParams,
      demand: { near: NEAR },
      priority: 87, // next free rung after asteroids (86)
      gates: 'aurora',
    },
    {
      key: 'aurora-jitter-mask',
      slot: runtime.jitterMaskSlot,
      req: () => undefined,
      demand: { shown: 'aurora', near: NEAR },
      priority: 89, // 88 is the black-hole deflection table's
    },
  ];
}
