import type { GalaxyIsmMapFluidParams } from '../../@types/GalaxyIsmMapFluidParams';
import type { GalaxyIsmMapGridRadius } from '../../@types/GalaxyIsmMapGridRadius';
import type { IsmMapArmForcing } from '../../@types/IsmMapArmForcing';
import type { IsmMapFluidEvents } from '../../@types/IsmMapFluidEvents';

/** What one fluid rebuild needs; the caller has checked the generator is on and `steps > 0`. */
export type IsmMapFluidDispatchInput = {
  readonly fluid: GalaxyIsmMapFluidParams;
  readonly grid: GalaxyIsmMapGridRadius;
  readonly armForcing: IsmMapArmForcing;
  readonly events: IsmMapFluidEvents;
};
