/** The Layer's settings tuple, read by `layer.ts` and `appSettingsSlices`. */

import { eyeSlice } from './eye/slice';

export const eyeLayerSettings = [eyeSlice] as const;
