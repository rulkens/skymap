/**
 * GalaxyFieldModel — the analytic field's derived half: every value the shell,
 * the stages and the probe read off one mixture input. Each node recomputes
 * exactly when its own declared key moves, so none of them has (or needs) an
 * invalidation site.
 */
import type { GalaxyFieldMixtureInput } from '../mixture/@types/GalaxyFieldMixtureInput';
import type { Derived } from '../../../../@types/gpu/Derived';
import type { DigVeilBudget } from '../placement/@types/DigVeilBudget';
import type { PlaceDustBudget } from '../placement/@types/PlaceDustBudget';
import type { DustHeaderLanes } from '../dust/@types/DustHeaderLanes';
import type { FieldSliceCounts } from './FieldSliceCounts';
import type { GalaxyFieldMixtureResult } from '../mixture/@types/GalaxyFieldMixtureResult';
import type { HiiSegment } from '../starFormation/@types/HiiSegment';

export type GalaxyFieldModel = {
  readonly centralField: Derived<GalaxyFieldMixtureResult, GalaxyFieldMixtureInput>;
  readonly dustHeaderLanes: Derived<DustHeaderLanes, GalaxyFieldMixtureInput>;
  readonly dustBudget: Derived<PlaceDustBudget | null, GalaxyFieldMixtureInput>;
  readonly digBudget: Derived<DigVeilBudget | null, GalaxyFieldMixtureInput>;
  readonly fieldPack: Derived<
    { packed: Float32Array; counts: FieldSliceCounts },
    GalaxyFieldMixtureInput
  >;
  readonly hiiPack: Derived<
    { packed: Float32Array; segments: readonly HiiSegment[] },
    GalaxyFieldMixtureInput
  >;
};
