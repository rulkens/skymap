/**
 * The Layer's asset rows: core's stand-in mesh (the residency the glint-to-mesh handover reads,
 * and the picture until the photoreal eye is in) and the eye slot, which load and release on the
 * same size gate, so the ~29 MB of model and maps stay off the boot path until the eye is large
 * enough to draw.
 */

import type { AssetWiringRow } from '../../../../@types/loading/AssetWiringRow';
import { meshAssetRow } from '../../../../services/engine/wiring/meshAssetRow';
import { meshPresentationsOf } from '../../../../utils/meshBodies/meshPresentationsOf';
import { EYE_BODY_ROWS } from '../../bodies/eyeBodyRows';
import type { EyeRuntime } from '../../@types/EyeRuntime';

export function eyeAssetRows(runtime: EyeRuntime): readonly AssetWiringRow[] {
  return meshPresentationsOf(EYE_BODY_ROWS).flatMap((presentation) => {
    const standIn = meshAssetRow(runtime.meshBodies, presentation);
    return [
      standIn,
      {
        key: 'eye',
        slot: runtime.eye.slot,
        req: () => undefined,
        demand: standIn.demand,
        priority: 87, // next free rung after the Layers ahead of it (86)
      },
    ];
  });
}
