import type { InterstellarDustSettings } from '../../@types/InterstellarDustSettings';
import type { ExtinctionSettings } from '../../../../@types/settings/ExtinctionSettings';

/** What the dust rows read: the Layer's settings plus core's reddening law (`settings.extinction`),
 *  which the star consumers share, so the dust section only hosts its knobs. */
export type DustTuningState = {
  readonly dust: InterstellarDustSettings;
  readonly extinction: ExtinctionSettings;
};
