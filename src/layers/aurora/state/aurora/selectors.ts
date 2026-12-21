import { createSelector } from '@reduxjs/toolkit';

import { selectSettings } from '../../../../state/settings/selectSettings';
import type { AuroraSettings } from '../../@types/AuroraSettings';

/** The one root hop for this slice, spelled `selectRoute` in every slice. */
export const selectRoute = createSelector(
  [selectSettings],
  (settings): AuroraSettings => settings.aurora,
);

/** The whole cluster, under the slice's own name. */
export const selectAurora = selectRoute;
