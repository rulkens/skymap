import { createAction, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { TraceSelection } from '../../../@types/trace/TraceSelection';
import type { TraceSelectionState } from '../../../@types/trace/TraceSelectionState';
import { nodeInserted, widthScrolled } from '../document/documentSlice';
import { galaxyLoaded, subjectCleared } from '../subject/subjectSlice';

const NOTHING: TraceSelectionState = {
  curve: null,
  node: null,
  ellipse: null,
  pending: null,
  draft: null,
  hover: null,
  scrolled: null,
};

export const selectionSlice = createSlice({
  name: 'selection',
  initialState: NOTHING as TraceSelectionState,
  reducers: {
    selectionChanged: (state, action: PayloadAction<Partial<TraceSelection>>) => ({
      ...state,
      ...action.payload,
    }),
    hoverChanged: (state, action: PayloadAction<number | null>) => {
      state.hover = action.payload;
    },
    scrollEnded: (state) => {
      state.scrolled = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(subjectCleared, () => NOTHING)
      .addCase(galaxyLoaded, (_, { payload }) => ({
        ...NOTHING,
        curve: payload.base.traceCurves.length ? 0 : null,
      }))
      .addCase(nodeInserted, (state, { payload }) => ({
        ...state,
        node: Math.floor(payload.at) + 1,
        ellipse: null,
      }))
      // Set in place: a further step on the same point is no change, and renders nothing.
      .addCase(widthScrolled, (state, { payload }) => {
        state.node = payload.node;
        state.ellipse = null;
        state.scrolled = payload.curve;
      });
  },
});

export const { selectionChanged, hoverChanged, scrollEnded } = selectionSlice.actions;

/** Saga command: a press on a curve, which may be the second of a join or a parent. */
export const curvePicked = createAction<number>('selection/curvePicked');
