import type { MilkyWayCloudGeneration } from '../cloud/@types/MilkyWayCloudGeneration';
import type { MilkyWayCloudRenderer } from '../cloud/@types/MilkyWayCloudRenderer';
import type { MilkyWayPickRenderer } from '../picking/@types/MilkyWayPickRenderer';
import type { ExtinctedUpsampleRenderer } from '../../../@types/rendering/ExtinctedUpsampleRenderer';
import type { UpsampleRenderer } from '../../../@types/rendering/UpsampleRenderer';
import type { FieldRig } from '../field/stages/@types/FieldRig';
import type { FieldState } from '../field/stages/@types/FieldState';
import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { FieldModelAsset } from '../field/@types/FieldModelAsset';
import type { GalaxyFieldMixtureInput } from '../field/mixture/@types/GalaxyFieldMixtureInput';
import type { FieldHostTuning } from '../field/host/@types/FieldHostTuning';

/**
 * The milkyWay Layer's whole runtime: the generated point cloud, its
 * two-pass renderer, the pick impostor, the extincted upsample (the aggregate
 * offscreen's and the field targets'), the v2 field's renderers and state and the
 * disk's pick code. Non-null throughout —
 * `create` builds them all before returning, which is what lets the passes
 * read them without a null check; the slot itself holds its host lazily.
 */
export type MilkyWayRuntime = {
  readonly cloud: MilkyWayCloudGeneration;
  readonly cloudRenderer: MilkyWayCloudRenderer;
  readonly pickRenderer: MilkyWayPickRenderer;
  /** Both glows composite through it where the dust drew a row: its full column dims them (spec R14). */
  readonly extinctedUpsampleRenderer: ExtinctedUpsampleRenderer;
  /** The same composite where the dust did not draw: a plain additive blit. */
  readonly upsampleRenderer: UpsampleRenderer;
  /** The field's renderers: made at boot, small, compiling nothing until the field part turns on. */
  readonly field: FieldRig;
  /** The field's app facts. Only `milkyWayPlanner` syncs it; the field's passes read the planner's value instead. */
  readonly fieldState: FieldState;
  /**
   * The field model's slot: the demand loop loads it, the planner reads its committed value. Its
   * request and value are null under v1, which has no field to model.
   */
  readonly fieldModelSlot: AssetSlot<FieldModelAsset | null, GalaxyFieldMixtureInput | null>;
  /** The host tuning for a `dust` setting: stable identity per value, so an unchanged frame re-tunes nothing. */
  readonly fieldTuningFor: (dust: boolean) => FieldHostTuning;
  readonly requestRender: () => void;
  /** The disk's pick code; the pick impostor, label, emphasis and selection row all read it. */
  readonly pickCode: number;
};
