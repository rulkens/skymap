import type { BloomSettings } from '../../../../../src/@types/settings/BloomSettings';
import type { ParamValues } from '../../../@types/params/ParamValues';

/** The app's bloom settings from the Bloom rows. */
export function bloomOf(values: ParamValues): BloomSettings {
  return {
    enabled: values.bloomEnabled === true,
    strength: values.bloomStrength as number,
    threshold: values.bloomThreshold as number,
  };
}
