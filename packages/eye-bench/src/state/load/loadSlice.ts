import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { LoadSlice } from '../../../@types/state/LoadSlice';

const initialState: LoadSlice = { status: 'idle', error: null };

export const loadSlice = createSlice({
  name: 'load',
  initialState,
  reducers: {
    loadStarted: (): LoadSlice => ({ status: 'loading', error: null }),
    loadSucceeded: (): LoadSlice => ({ status: 'ready', error: null }),
    loadFailed: (_, action: PayloadAction<string>): LoadSlice => ({
      status: 'error',
      error: action.payload,
    }),
  },
});

export const { loadStarted, loadSucceeded, loadFailed } = loadSlice.actions;
