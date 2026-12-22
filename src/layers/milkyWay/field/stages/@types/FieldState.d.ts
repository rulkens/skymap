import type { AssetSlot } from '../../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { GalaxyIsmMap } from '../../../../../@types/galaxy/GalaxyIsmMap';
import type { GalaxyIsmMapGridRadius } from '../../ismMap/@types/GalaxyIsmMapGridRadius';
import type { FieldStageLedger } from './FieldStageLedger';
import type { IsmMapFluidRequest } from '../../ismMap/render/@types/IsmMapFluidRequest';
import type { FieldModelAsset } from '../../@types/FieldModelAsset';

/**
 * The field's app facts, held on the Milky Way runtime beside its renderers: which stage rows
 * have run for what, the noise bake's progress, the CPU copy of the ISM map and the values
 * memoised off it. The GPU facts (what is resident, what is baked) are never mirrored here.
 */
export type FieldState = {
  /** The committed model with its input, as `syncField` last settled on it; null before the model commits and after the field goes off. */
  committed: FieldModelAsset | null;
  readonly ledger: FieldStageLedger;
  /** True between the field's on edge and its off edge; the edge itself is the trigger for allocation and release. */
  active: boolean;
  /** The noise bake: running while its job is in flight; `abort` cancels a bake whose field went off. */
  bake: { running: boolean; failed: boolean; abort: AbortController | null };
  /** The ISM map rebuild: committed once its fluid run lands, and still the previous one while a rebuild runs. */
  readonly ismMap: AssetSlot<null, IsmMapFluidRequest>;
  /** The star-grain bake: `contrast` is the exponent last started (null before the first), so an unchanged one never re-runs; `abort` cancels a bake a newer contrast or the off edge supersedes. */
  grain: { contrast: number | null; running: boolean; abort: AbortController | null };
  /** The CPU copy of the packed map that `youngStars.invMeanNorm` reads, filled by `readbackIsmMap`; released when its grid moves. */
  readonly ismCopy: AssetSlot<GalaxyIsmMap, GalaxyIsmMapGridRadius>;
  /** `invMeanNorm` memoised on (map identity, gamma): gamma is a live knob that moves between landings. */
  youngMean: {
    readonly map: GalaxyIsmMap | null;
    readonly gamma: number;
    readonly invMeanNorm: number;
  } | null;
};
