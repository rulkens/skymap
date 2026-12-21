import { interstellarDustSlice } from './interstellarDust/slice';

/** The interstellarDust Layer's settings tuple, folded into `appSettingsSlices` from here. */
export const interstellarDustLayerSettings = [interstellarDustSlice] as const;
