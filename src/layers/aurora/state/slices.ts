import { auroraSlice } from './aurora/slice';

/** The Layer's settings tuple, read by `layer.ts` and `appSettingsSlices`. */
export const auroraLayerSettings = [auroraSlice] as const;
