import type { FieldHostTuning } from '../../host/@types/FieldHostTuning';
import type { GalaxyFieldMixtureInput } from '../../mixture/@types/GalaxyFieldMixtureInput';

/** The model's input, read off the host tuning: the one place the two shapes meet. */
export function fieldMixtureInputOf(tuning: FieldHostTuning): GalaxyFieldMixtureInput {
  return {
    geometry: tuning.geometry,
    fieldTuning: tuning.field,
    seed: tuning.seed,
    extras: tuning.extras,
    sigmaDerivTexels: tuning.render.orientationSigmaDerivTexels,
    sigmaIntegTexels: tuning.render.orientationSigmaIntegTexels,
    orientationViewWanted: tuning.render.debugViews.orientation > 0,
  };
}
