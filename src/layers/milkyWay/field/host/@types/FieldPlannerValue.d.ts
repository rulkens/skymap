import type { FieldFramePlan } from '../../@types/FieldFramePlan';
import type { FieldHostTuning } from './FieldHostTuning';
import type { GalaxyFieldMixtureInput } from '../../mixture/@types/GalaxyFieldMixtureInput';

/**
 * `milkyWayPlanner`'s value: the tuning, the model input and the one plan this frame encodes and
 * composites, or null while the field is off or not yet drawable (volumes baking, textures not
 * resident). The compute and the composite read it from `ctx.snapshot.plans`, never the state.
 */
export type FieldPlannerValue = {
  readonly tuning: FieldHostTuning;
  readonly input: GalaxyFieldMixtureInput;
  readonly plan: FieldFramePlan;
} | null;
