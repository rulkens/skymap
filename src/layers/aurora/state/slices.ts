/** The Layer's settings tuple, read by `layer.ts` and `appSettingsSlices`. */

import { auroraSlice } from './aurora/slice';

export const auroraLayerSettings = [auroraSlice] as const;
