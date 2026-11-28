import type { EyeSettings } from '../../@types/EyeSettings';

/** Off: the eye is drawn only with `layers=eye` in the link or from the Debug panel. */
export const initialState: EyeSettings = {
  enabled: false,
  items: { eye: { enabled: true } },
};
