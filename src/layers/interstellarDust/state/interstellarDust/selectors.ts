import { createSelector } from '@reduxjs/toolkit';

import { selectSettings } from '../../../../state/settings/selectSettings';
import type { InterstellarDustSettings } from '../../@types/InterstellarDustSettings';

/** The one root hop for this slice, spelled `selectRoute` in every slice. */
export const selectRoute = createSelector(
  [selectSettings],
  (settings): InterstellarDustSettings => settings.interstellarDust,
);

/** The whole cluster, under the slice's own name. */
export const selectInterstellarDust = selectRoute;
