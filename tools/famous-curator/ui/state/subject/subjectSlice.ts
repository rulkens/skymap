import { createAction, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import type { TraceDocBase } from '../../../@types/trace/TraceDocBase';
import type { TraceSubject } from '../../../@types/trace/TraceSubject';
import type { TraceSubjectState } from '../../../@types/trace/TraceSubjectState';

/** One action for every slice, so no render sees the galaxy without its document. */
export const galaxyLoaded = createAction<{
  subject: TraceSubject;
  width: number;
  height: number;
  doc: TraceDoc;
  base: TraceDocBase;
}>('subject/galaxyLoaded');

const initialState: TraceSubjectState = { subject: null, width: 0, height: 0, error: null };

export const subjectSlice = createSlice({
  name: 'subject',
  initialState: initialState as TraceSubjectState,
  reducers: {
    subjectCleared: () => initialState,
    subjectFailed: (_, action: PayloadAction<string>) => ({
      ...initialState,
      error: action.payload,
    }),
  },
  extraReducers: (builder) => {
    builder.addCase(galaxyLoaded, (_, { payload: { subject, width, height } }) => ({
      subject,
      width,
      height,
      error: null,
    }));
  },
});

export const { subjectCleared, subjectFailed } = subjectSlice.actions;
