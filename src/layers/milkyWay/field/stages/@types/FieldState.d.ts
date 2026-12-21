import type { AssetSlot } from '../../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { GalaxyIsmMap } from '../../../../../@types/galaxy/GalaxyIsmMap';
import type { GalaxyIsmMapGridRadius } from '../../ismMap/@types/GalaxyIsmMapGridRadius';
import type { FieldHostTuning } from '../../host/@types/FieldHostTuning';
import type { GalaxyFieldMixtureInput } from '../../mixture/@types/GalaxyFieldMixtureInput';
import type { FieldStageLedger } from './FieldStageLedger';
import type { GalaxyFieldModel } from '../../@types/GalaxyFieldModel';
import type { GalaxyFieldModelGraph } from '../../@types/GalaxyFieldModelGraph';

/**
 * The field's app facts, held on the Milky Way runtime beside its renderers: which stage rows
 * have run for what, the noise bake's progress, the CPU copy of the ISM map and the values
 * memoised off it. The GPU facts (what is resident, what is baked) are never mirrored here.
 */
export type FieldState = {
  /** The memoised model builder; `syncField` runs it whenever the mixture input changes. */
  readonly computeModel: GalaxyFieldModelGraph;
  /** The model of the input `syncField` last settled on; null before the first sync. */
  model: GalaxyFieldModel | null;
  readonly ledger: FieldStageLedger;
  /** True between the field's on edge and its off edge; the edge itself is the trigger for allocation and release. */
  active: boolean;
  /** The noise bake: running while its job is in flight; `abort` cancels a bake whose field went off. */
  bake: { running: boolean; failed: boolean; abort: AbortController | null };
  /** The CPU copy of the packed map that `youngStars.invMeanNorm` reads, filled by `readbackIsmMap`; released when its grid moves. */
  readonly ismCopy: AssetSlot<GalaxyIsmMap, GalaxyIsmMapGridRadius>;
  /** The mixture input derived from the last tuning, kept so an unchanged tuning hands the model the same object. */
  input: { readonly tuning: FieldHostTuning; readonly value: GalaxyFieldMixtureInput } | null;
  /** `invMeanNorm` memoised on (map identity, gamma): gamma is a live knob that moves between landings. */
  youngMean: {
    readonly map: GalaxyIsmMap | null;
    readonly gamma: number;
    readonly invMeanNorm: number;
  } | null;
};
