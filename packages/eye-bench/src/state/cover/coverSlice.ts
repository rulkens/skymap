/**
 * coverSlice — how far the panel reaches over the canvas, as the app's `viewCover` keeps its
 * panels': the panel measures itself (`useViewCover`) and the Viewport loop centres the view in
 * what is left (`coverShiftNdc`) and keeps the labels there. No panel (`ui=0`) is no cover.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { InsetsPx } from '../../../../../src/@types/layout/InsetsPx';
import type { ViewCover } from '../../../../../src/@types/layout/ViewCover';
import { NO_INSETS_PX } from '../../../../../src/data/layout/noInsetsPx';

export const coverSlice = createSlice({
  name: 'cover',
  initialState: NO_INSETS_PX as InsetsPx,
  reducers: {
    coverChanged: (_state, action: PayloadAction<ViewCover | null>) =>
      action.payload === null
        ? NO_INSETS_PX
        : { ...NO_INSETS_PX, [action.payload.edge]: action.payload.reachPx },
  },
});

export const { coverChanged } = coverSlice.actions;
