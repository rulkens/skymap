import type { DustHeaderLanes } from '../dust/@types/DustHeaderLanes';
import type { ExtraGalaxySpec } from '../../../../@types/galaxy/ExtraGalaxySpec';
import type { FieldSliceCounts } from '../@types/FieldSliceCounts';
import type { GalaxyFieldComponent } from '../mixture/@types/GalaxyFieldComponent';
import type { GalaxyFieldExtra } from '../mixture/@types/GalaxyFieldExtra';
import type { GalaxyFieldMixtureInput } from '../mixture/@types/GalaxyFieldMixtureInput';
import type { GalaxyFieldMixtureResult } from '../mixture/@types/GalaxyFieldMixtureResult';
import type { GalaxyFieldModelGraph } from '../@types/GalaxyFieldModelGraph';
import type { IsmMapArmForcing } from '../ismMap/@types/IsmMapArmForcing';
import type { IsmMapFluidEvents } from '../ismMap/@types/IsmMapFluidEvents';
import { buildGalaxyIsmMapArmForcing } from '../ismMap/utils/buildGalaxyIsmMapArmForcing';
import { buildGalaxyIsmMapFluidEvents } from '../ismMap/utils/buildGalaxyIsmMapFluidEvents';
import type { HiiSegment } from '../starFormation/@types/HiiSegment';
import { transformGalaxyFieldComponent } from '../mixture/utils/transformGalaxyFieldComponent';
import { buildGalaxyFieldMixture } from '../mixture/utils/galaxyFieldMixture';
import { buildHiiShellsAndYoungWithSegments } from '../starFormation/utils/buildHiiShellsAndYoungWithSegments';
import type { HiiShellsAndYoungResult } from '../starFormation/@types/HiiShellsAndYoungResult';
import { createDerived } from '../../../../services/gpu/lib/createDerived';
import { deriveDustHeaderLanes } from '../dust/utils/deriveDustHeaderLanes';
import { packFieldSlices } from '../utils/packFieldSlices';
import { packHiiSlices } from '../utils/packHiiSlices';
import { computeDigVeilBudget } from '../placement/utils/computeDigVeilBudget';
import type { DigVeilBudget } from '../placement/@types/DigVeilBudget';
import { computePlaceDustBudget } from '../placement/utils/computePlaceDustBudget';
import type { PlaceDustBudget } from '../placement/@types/PlaceDustBudget';
import { EMPTY_SHELLS_AND_YOUNG } from '../starFormation/data/emptyShellsAndYoung';
import { buildHiiRegions } from '../starFormation/utils/buildHiiRegions';

const NO_FORCING: IsmMapArmForcing = new Float32Array(0);
const NO_EVENTS: IsmMapFluidEvents = [];

/**
 * The derived half of the analytic field: one memoized node per value the stage rows, the planner
 * and the probe read, folded into a plain `GalaxyFieldModel` per call. Per INSTANCE, never
 * module-level — every node holds its own last key/value. Each call passes the current mixture
 * input, so no node can key on a stale galaxy.
 */
export function createGalaxyFieldModel(): GalaxyFieldModelGraph {
  /** Into world space — extras only; the central galaxy stays in its own frame. */
  function place(
    components: readonly GalaxyFieldComponent[],
    transform: Pick<ExtraGalaxySpec, 'pos' | 'scale' | 'rotY' | 'tiltX'>,
  ): readonly GalaxyFieldComponent[] {
    return components.map((c) => transformGalaxyFieldComponent(c, transform));
  }

  function extraFieldMixture(
    extra: GalaxyFieldExtra,
    input: GalaxyFieldMixtureInput,
  ): readonly GalaxyFieldComponent[] {
    return place(
      buildGalaxyFieldMixture(extra.geometry, input.fieldTuning).components,
      extra.transform,
    );
  }

  /**
   * `geometry.seed` is what `buildHiiRegions` was called with when it still
   * lived inside `buildGalaxyFieldMixture` — the field's own generated seed,
   * not a re-derivation. `ismMap` is null for every extra: extras have no
   * ISM-map generator of their own.
   */
  function extraHiiMixture(
    extra: GalaxyFieldExtra,
    input: GalaxyFieldMixtureInput,
  ): readonly GalaxyFieldComponent[] {
    return place(
      buildHiiRegions(
        extra.geometry,
        input.fieldTuning,
        input.fieldTuning.starFormation,
        extra.geometry.seed,
        null,
      ),
      extra.transform,
    );
  }

  /** The CENTRAL galaxy's field mixture, with the spur/arm-cloud reservations it carries. */
  const centralField = createDerived<GalaxyFieldMixtureResult, GalaxyFieldMixtureInput>({
    key: (input) => [input.geometry, input.fieldTuning.disc, input.fieldTuning.arms],
    compute: (input) => {
      const geo = input.geometry;
      // No galaxy means zero components — which draws nothing, not the same as stale.
      if (!geo) return { components: [], spurCloudReservation: null, armCloudReservation: null };
      return buildGalaxyFieldMixture(geo, input.fieldTuning);
    },
  });

  /**
   * The central galaxy's HII tier — extras never take DIG, so only this path
   * pays `buildHiiShellsAndYoungWithSegments`' bookkeeping. `arms` enters the
   * key as `widthScale` alone: HII reads the arms only through `armCrossSigma`,
   * so a whole-section edge would rebuild its O(rings x az x arms) CDF sweep on
   * an arm-cloud drag that cannot change the output.
   */
  const centralHii = createDerived<HiiShellsAndYoungResult, GalaxyFieldMixtureInput>({
    key: (input) => [
      input.geometry,
      input.fieldTuning.hii,
      input.fieldTuning.starFormation,
      input.fieldTuning.arms.widthScale,
    ],
    compute: (input) => {
      const geo = input.geometry;
      if (!geo) return EMPTY_SHELLS_AND_YOUNG;
      return buildHiiShellsAndYoungWithSegments(
        geo,
        input.fieldTuning,
        input.fieldTuning.starFormation,
        geo.seed,
      );
    },
  });

  /**
   * Each extra's own mixtures, already in world space — index-parallel to
   * `input.extras`. Two nodes rather than one pair: the tiers answer to
   * different tuning sections, so a move rebuilds only the half that moved.
   */
  const extraFieldMixtures = createDerived<
    readonly (readonly GalaxyFieldComponent[])[],
    GalaxyFieldMixtureInput
  >({
    key: (input) => [input.extras, input.fieldTuning.disc, input.fieldTuning.arms],
    compute: (input) => input.extras.map((extra) => extraFieldMixture(extra, input)),
  });

  const extraHiiMixtures = createDerived<
    readonly (readonly GalaxyFieldComponent[])[],
    GalaxyFieldMixtureInput
  >({
    key: (input) => [
      input.extras,
      input.fieldTuning.hii,
      input.fieldTuning.starFormation,
      input.fieldTuning.arms.widthScale,
    ],
    compute: (input) => input.extras.map((extra) => extraHiiMixture(extra, input)),
  });

  /** The header's dust lanes — read every frame, moved only by geometry or the dust section. */
  const dustHeaderLanes = createDerived<DustHeaderLanes, GalaxyFieldMixtureInput>({
    key: (input) => [input.geometry, input.fieldTuning.dust],
    compute: (input) => {
      const dust = input.fieldTuning.dust;
      return deriveDustHeaderLanes(input.geometry, dust, dust.enabled);
    },
  });

  /**
   * The analytic dust lane's RESERVATION, CENTRAL galaxy only. The CPU only
   * ever sees this budget/uniform shape — `placeDust.wesl` decides slot
   * CONTENT on the GPU. `dust.enabled` gates it the way `disc.enabled`/
   * `arms.enabled` gate their shader loops: an off pill reserves nothing.
   */
  const dustBudget = createDerived<PlaceDustBudget | null, GalaxyFieldMixtureInput>({
    key: (input) => [input.geometry, input.fieldTuning.dust],
    compute: (input) => {
      const geo = input.geometry;
      const dust = input.fieldTuning.dust;
      return geo && dust.enabled ? computePlaceDustBudget(geo, dust) : null;
    },
  });

  /**
   * The DIG veil's RESERVATION, CENTRAL galaxy only. Keyed on `centralHii`'s
   * whole record rather than the two flux lanes it reads: what used to be a
   * "call this after the HII rebuild" rule at two sites is now a declared edge.
   */
  const digBudget = createDerived<DigVeilBudget | null, GalaxyFieldMixtureInput>({
    key: (input) => [input.geometry, input.fieldTuning.hii.dig, centralHii.get(input)],
    compute: (input) => {
      const geo = input.geometry;
      if (!geo) return null;
      const hii = centralHii.get(input);
      return computeDigVeilBudget(geo, input.fieldTuning, hii.shellFluxSum, hii.recentEventCount);
    },
  });

  const fieldPack = createDerived<
    { packed: Float32Array; counts: FieldSliceCounts },
    GalaxyFieldMixtureInput
  >({
    key: (input) => [centralField.get(input), extraFieldMixtures.get(input), dustBudget.get(input)],
    compute: (input) =>
      packFieldSlices(
        centralField.get(input).components,
        extraFieldMixtures.get(input),
        dustBudget.get(input)?.count ?? 0,
      ),
  });

  const hiiPack = createDerived<
    { packed: Float32Array; segments: readonly HiiSegment[] },
    GalaxyFieldMixtureInput
  >({
    key: (input) => [centralHii.get(input), extraHiiMixtures.get(input), digBudget.get(input)],
    compute: (input) =>
      packHiiSlices(
        centralHii.get(input),
        extraHiiMixtures.get(input),
        digBudget.get(input)?.count ?? 0,
      ),
  });

  /** The fluid generator's two CPU inputs exist only while it runs; off, both are empty. */
  const fluidOn = (input: GalaxyFieldMixtureInput): boolean =>
    input.geometry !== null &&
    input.fieldTuning.ismMap.generator !== 'none' &&
    input.fieldTuning.ismMapFluid.steps > 0;

  /** The builder memoises on exactly the arm fields it reads, so a wider key here costs a lookup, not a rebuild. */
  const armForcing = createDerived<IsmMapArmForcing, GalaxyFieldMixtureInput>({
    key: (input) => [input.geometry, input.fieldTuning.arms, fluidOn(input)],
    compute: (input) =>
      input.geometry && fluidOn(input)
        ? buildGalaxyIsmMapArmForcing(input.geometry, input.fieldTuning)
        : NO_FORCING,
  });

  const fluidEvents = createDerived<IsmMapFluidEvents, GalaxyFieldMixtureInput>({
    key: (input) => [
      armForcing.get(input),
      input.geometry,
      input.fieldTuning.ismMapFluid,
      input.seed,
    ],
    compute: (input) =>
      input.geometry && fluidOn(input)
        ? buildGalaxyIsmMapFluidEvents(input.geometry, input.fieldTuning, input.seed)
        : NO_EVENTS,
  });

  return (input) => ({
    centralField: centralField.get(input),
    dustHeaderLanes: dustHeaderLanes.get(input),
    dustBudget: dustBudget.get(input),
    digBudget: digBudget.get(input),
    fieldPack: fieldPack.get(input),
    hiiPack: hiiPack.get(input),
    armForcing: armForcing.get(input),
    fluidEvents: fluidEvents.get(input),
  });
}
