import type { GalaxyFieldMixtureInput } from '../../mixture/@types/GalaxyFieldMixtureInput';
import { fieldMixtureInputOf } from '../../stages/utils/fieldMixtureInputOf';
import type { FieldHostTuning } from '../@types/FieldHostTuning';

/**
 * The model input of each field tuning, built once per dust setting like the tunings themselves:
 * the field model's asset row hands it out as its request, so one object per setting is what
 * makes an unchanged frame read as unchanged and a dust toggle as exactly one reload.
 */
export function milkyWayFieldInputFor(
  tuningFor: (dust: boolean) => FieldHostTuning,
): (dust: boolean) => GalaxyFieldMixtureInput {
  const withDust = fieldMixtureInputOf(tuningFor(true));
  const withoutDust = fieldMixtureInputOf(tuningFor(false));
  return (dust) => (dust ? withDust : withoutDust);
}
