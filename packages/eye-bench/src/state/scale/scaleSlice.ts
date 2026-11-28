/**
 * scaleSlice — the scale bar's legend, as the app's `engineScaleChanged` keeps it: the Viewport
 * loop publishes it every frame and an unchanged legend keeps the old state, so the bar
 * re-renders only when its label or width moves.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ScaleInfo } from '../../../../../src/@types/engine/ScaleInfo';

export const scaleSlice = createSlice({
  name: 'scale',
  initialState: null as ScaleInfo | null,
  reducers: {
    scaleChanged: (state, action: PayloadAction<ScaleInfo | null>) =>
      state?.label === action.payload?.label && state?.widthPx === action.payload?.widthPx
        ? state
        : action.payload,
  },
});

export const { scaleChanged } = scaleSlice.actions;
