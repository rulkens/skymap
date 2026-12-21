import type { GalaxyDescription } from '../../../../../../@types/galaxy/GalaxyDescription';
import type { GalaxyFieldTuning } from '../../../mixture/@types/GalaxyFieldTuning';
import type { GalaxyIsmMapGridRadius } from '../../@types/GalaxyIsmMapGridRadius';

/** What one fluid rebuild needs; the caller has checked the generator is on and `steps > 0`. */
export type IsmMapFluidDispatchInput = {
  readonly geometry: GalaxyDescription;
  readonly tuning: GalaxyFieldTuning;
  readonly seed: number;
  readonly grid: GalaxyIsmMapGridRadius;
};
