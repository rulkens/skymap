import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { FoldsSlice } from '../../../@types/state/FoldsSlice';
import { defaultFoldsOpen } from '../../utils/folds/defaultFoldsOpen';

const initialState: FoldsSlice = { open: defaultFoldsOpen() };

/** foldsSlice — which panel sections and groups are open; `watchFoldsSaga` restores and saves it. */
export const foldsSlice = createSlice({
  name: 'folds',
  initialState,
  reducers: {
    foldToggled: (state, action: PayloadAction<string>) => {
      state.open[action.payload] = state.open[action.payload] !== true;
    },
    /** Saved flags over the defaults: a section or group added since keeps its default. */
    foldsRestored: (state, action: PayloadAction<Readonly<Record<string, boolean>>>) => {
      Object.assign(state.open, action.payload);
    },
  },
});

export const { foldToggled, foldsRestored } = foldsSlice.actions;
