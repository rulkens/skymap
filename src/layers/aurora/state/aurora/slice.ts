/** aurora — the Layer's settings cluster; `setVisibility` writes the switch. */

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { AuroraDebugView } from '../../@types/AuroraDebugView';
import type { BandBakeParams } from '../../band/@types/BandBakeParams';
import { BAND_BAKE_DEFAULTS } from '../../band/data/bandBakeParams.constants';
import type { SheetLight } from '../../curtains/@types/SheetLight';
import { SHEET_LIGHT_DEFAULTS } from '../../curtains/data/sheetLight.constants';
import { initialState } from './initialState';

export const auroraSlice = createSlice({
  name: 'settings/aurora',
  reducerPath: 'aurora',
  initialState,
  reducers: {
    setAuroraDebugView: (aurora, action: PayloadAction<AuroraDebugView>) => {
      aurora.debugView = action.payload;
    },
    /** Each write re-bakes the band on the GPU, most of a second. */
    setAuroraBandParams: (aurora, action: PayloadAction<Partial<BandBakeParams>>) => {
      aurora.band = { ...aurora.band, ...action.payload };
    },
    setAuroraSheetLight: (aurora, action: PayloadAction<Partial<SheetLight>>) => {
      aurora.sheet = { ...aurora.sheet, ...action.payload };
    },
    /** The debug section's Reset: the bake's parameters and the sheet's light together. */
    resetAuroraTuning: (aurora) => {
      aurora.band = BAND_BAKE_DEFAULTS;
      aurora.sheet = SHEET_LIGHT_DEFAULTS;
    },
    setAuroraPreviewStage: (aurora, action: PayloadAction<number>) => {
      aurora.previewStage = action.payload;
    },
    setAuroraPreviewFollows: (aurora, action: PayloadAction<boolean>) => {
      aurora.previewFollows = action.payload;
    },
    setAuroraPreviewZoom: (aurora, action: PayloadAction<number>) => {
      aurora.previewZoom = action.payload;
    },
    setAuroraPreviewPan: (aurora, action: PayloadAction<number>) => {
      aurora.previewPan = action.payload;
    },
  },
});

export const {
  setAuroraDebugView,
  setAuroraBandParams,
  setAuroraSheetLight,
  resetAuroraTuning,
  setAuroraPreviewStage,
  setAuroraPreviewFollows,
  setAuroraPreviewZoom,
  setAuroraPreviewPan,
} = auroraSlice.actions;
