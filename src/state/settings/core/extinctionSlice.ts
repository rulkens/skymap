/** extinction — the dust's reddening law (R_V, redness); the DebugPanel's dust section writes it. */

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { EXTINCTION_BUILD_RV } from '../../../data/rendering/extinctionBuildRv.constants';
import type { ExtinctionSettings } from '../../../@types/settings/ExtinctionSettings';

const initialState: ExtinctionSettings = { rv: EXTINCTION_BUILD_RV, redness: 1 };

export const extinctionSlice = createSlice({
  name: 'settings/extinction',
  reducerPath: 'extinction',
  initialState,
  reducers: {
    setExtinctionRv: (extinction, action: PayloadAction<number>) => {
      extinction.rv = action.payload;
    },
    setExtinctionRedness: (extinction, action: PayloadAction<number>) => {
      extinction.redness = action.payload;
    },
  },
});

export const { setExtinctionRv, setExtinctionRedness } = extinctionSlice.actions;
