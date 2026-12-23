import { createAction, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { TraceListState } from '../../../@types/trace/TraceListState';
import type { TraceStatus } from '../../../@types/trace/TraceStatus';
import type { TraceSubjectEntry } from '../../../@types/trace/TraceSubjectEntry';

const initialState: TraceListState = { subjects: [], activeId: null, error: null };

export const listSlice = createSlice({
  name: 'list',
  initialState: initialState as TraceListState,
  reducers: {
    listLoaded: (state, action: PayloadAction<TraceSubjectEntry[]>) => ({
      ...state,
      subjects: action.payload,
      error: null,
    }),
    listFailed: (state, action: PayloadAction<string>) => {
      state.error = action.payload;
    },
    activeChanged: (state, action: PayloadAction<string | null>) => {
      state.activeId = action.payload;
    },
    statusChanged: (state, action: PayloadAction<{ id: string; status: TraceStatus }>) => {
      const subject = state.subjects.find((s) => s.id === action.payload.id);
      if (subject) (subject as { status: TraceStatus }).status = action.payload.status;
    },
  },
});

export const { listLoaded, listFailed, activeChanged, statusChanged } = listSlice.actions;

/** Saga commands: a waiting write lands before the other galaxy opens. */
export const galaxyRequested = createAction<string>('list/galaxyRequested');
export const stepRequested = createAction<number>('list/stepRequested');
/** Saga command: give up the unwritten work and read the open galaxy again. */
export const reloadRequested = createAction('list/reloadRequested');
/** Saga command: go to this address once the waiting change is written. */
export const leaveRequested = createAction<string>('list/leaveRequested');
/** The trace view is mounted, or gone to the crop view. */
export const viewOpened = createAction('list/viewOpened');
export const viewClosed = createAction('list/viewClosed');
