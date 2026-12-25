import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { TraceViewSettings } from '../../../@types/trace/TraceViewSettings';
import type { TraceViewState } from '../../../@types/trace/TraceViewState';
import { DEFAULT_VIEW_SETTINGS } from '../../trace/data/defaultViewSettings.constant';
import { discDrawn, redone, undone } from '../document/documentSlice';
import { galaxyLoaded } from '../subject/subjectSlice';

export const DEFAULT_VIEW_STATE: TraceViewState = {
  settings: DEFAULT_VIEW_SETTINGS,
  hidden: false,
  discOpen: false,
  zoomReset: 0,
};

export const viewSlice = createSlice({
  name: 'view',
  initialState: DEFAULT_VIEW_STATE as TraceViewState,
  reducers: {
    settingsChanged: (state, action: PayloadAction<Partial<TraceViewSettings>>) => {
      state.settings = { ...state.settings, ...action.payload };
    },
    hiddenToggled: (state) => {
      state.hidden = !state.hidden;
    },
    discEditorOpened: (state) => {
      state.discOpen = true;
    },
    discEditorClosed: (state) => {
      state.discOpen = false;
    },
    zoomWasReset: (state) => {
      state.zoomReset++;
    },
  },
  extraReducers: (builder) => {
    builder
      // A galaxy without a disc opens on the drawing, and leaves it only by its button.
      .addCase(galaxyLoaded, (state, { payload }) => {
        state.hidden = false;
        state.discOpen = !payload.base.recipeDisc && !payload.doc.drawnDisc;
      })
      .addCase(discDrawn, (state) => {
        state.discOpen = true;
      })
      // What was undone has to be seen.
      .addCase(undone, (state) => {
        state.hidden = false;
      })
      .addCase(redone, (state) => {
        state.hidden = false;
      });
  },
});

export const { settingsChanged, hiddenToggled, discEditorOpened, discEditorClosed, zoomWasReset } =
  viewSlice.actions;
