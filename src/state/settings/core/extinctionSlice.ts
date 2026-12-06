/** extinction — the R_V of the dust's reddening law; the DebugPanel's dust section writes it. */

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { EXTINCTION_BUILD_RV } from '../../../data/rendering/extinctionBuildRv';
import type { ExtinctionSettings } from '../../../@types/settings/ExtinctionSettings';

const initialState: ExtinctionSettings = { rv: EXTINCTION_BUILD_RV };

export const extinctionSlice = createSlice({
  name: 'settings/extinction',
  reducerPath: 'extinction',
  initialState,
  reducers: {
    setExtinctionRv: (extinction, action: PayloadAction<number>) => {
      extinction.rv = action.payload;
    },
  },
});

export const { setExtinctionRv } = extinctionSlice.actions;
