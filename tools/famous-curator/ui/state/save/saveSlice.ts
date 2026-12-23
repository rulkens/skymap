import { createAction, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { GalaxyAnnotation } from '../../../../@types/galaxyStructure/GalaxyAnnotation';
import type { TraceSaveFailure } from '../../../@types/trace/TraceSaveFailure';
import type { TraceSaveState } from '../../../@types/trace/TraceSaveState';
import { reloadRequested } from '../list/listSlice';
import { galaxyLoaded } from '../subject/subjectSlice';

const initialState: TraceSaveState = { waiting: false, outstanding: 0, failed: null, hashes: {} };

export const saveSlice = createSlice({
  name: 'save',
  initialState: initialState as TraceSaveState,
  reducers: {
    saveQueued: (state) => {
      state.waiting = true;
    },
    /** A null annotation removes the file; `force` writes over whatever is there. */
    writeRequested: (
      state,
      _: PayloadAction<{ id: string; annotation: GalaxyAnnotation | null; force?: boolean }>,
    ) => {
      state.waiting = false;
      state.outstanding++;
    },
    saveWritten: (state, { payload }: PayloadAction<{ id: string; hash: string }>) => ({
      ...state,
      outstanding: state.outstanding - 1,
      failed: state.failed?.id === payload.id ? null : state.failed,
      hashes: { ...state.hashes, [payload.id]: payload.hash },
    }),
    saveFailed: (state, action: PayloadAction<TraceSaveFailure>) => ({
      ...state,
      outstanding: state.outstanding - 1,
      failed: action.payload,
    }),
  },
  extraReducers: (builder) => {
    builder
      .addCase(galaxyLoaded, (state, { payload: { subject } }) => ({
        ...state,
        hashes: { ...state.hashes, [subject.id]: subject.annotationHash },
      }))
      // The owner gave up the unwritten work for the file's.
      .addCase(reloadRequested, (state) => ({ ...state, waiting: false, failed: null }));
  },
});

export const { saveQueued, writeRequested, saveWritten, saveFailed } = saveSlice.actions;

/** Saga command: write a waiting change now. */
export const flushRequested = createAction('save/flushRequested');
/** Saga command: send the failed write again. */
export const retryRequested = createAction('save/retryRequested');
