import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CellSlice } from '../../../@types/state/CellSlice';

const initialState: CellSlice = { status: 'idle', error: null };

export const cellSlice = createSlice({
  name: 'cell',
  initialState,
  reducers: {
    cellLoadStarted: (): CellSlice => ({ status: 'loading', error: null }),
    cellLoaded: (): CellSlice => ({ status: 'ready', error: null }),
    cellMissing: (): CellSlice => ({ status: 'missing', error: null }),
    cellFailed: (_, action: PayloadAction<string>): CellSlice => ({
      status: 'error',
      error: action.payload,
    }),
  },
});

export const { cellLoadStarted, cellLoaded, cellMissing, cellFailed } = cellSlice.actions;
