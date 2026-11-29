import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CellAssetId } from '../../../../../src/layers/retinalCells/chain/@types/CellAssetId';
import type { CellSlice } from '../../../@types/state/CellSlice';

const IDLE = { status: 'idle', error: null } as const;
const initialState: CellSlice = { cell: IDLE, chain: IDLE };

export const cellSlice = createSlice({
  name: 'cell',
  initialState,
  reducers: {
    cellLoadStarted: (state, action: PayloadAction<CellAssetId>): CellSlice => ({
      ...state,
      [action.payload]: { status: 'loading', error: null },
    }),
    cellLoaded: (state, action: PayloadAction<CellAssetId>): CellSlice => ({
      ...state,
      [action.payload]: { status: 'ready', error: null },
    }),
    cellMissing: (state, action: PayloadAction<CellAssetId>): CellSlice => ({
      ...state,
      [action.payload]: { status: 'missing', error: null },
    }),
    cellFailed: (state, action: PayloadAction<{ id: CellAssetId; error: string }>): CellSlice => ({
      ...state,
      [action.payload.id]: { status: 'error', error: action.payload.error },
    }),
  },
});

export const { cellLoadStarted, cellLoaded, cellMissing, cellFailed } = cellSlice.actions;
