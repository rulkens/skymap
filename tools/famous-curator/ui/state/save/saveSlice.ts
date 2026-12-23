import { createAction, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { GalaxyAnnotation } from '../../../../@types/galaxyStructure/GalaxyAnnotation';
import type { TraceSaveState } from '../../../@types/trace/TraceSaveState';

const initialState: TraceSaveState = { waiting: false, outstanding: 0, error: null };

export const saveSlice = createSlice({
  name: 'save',
  initialState: initialState as TraceSaveState,
  reducers: {
    saveQueued: (state) => {
      state.waiting = true;
    },
    /** A null annotation removes the file. */
    writeRequested: (
      state,
      _: PayloadAction<{ id: string; annotation: GalaxyAnnotation | null }>,
    ) => {
      state.waiting = false;
      state.outstanding++;
    },
    saveWritten: (state) => {
      state.outstanding--;
      state.error = null;
    },
    saveFailed: (state, action: PayloadAction<string>) => {
      state.outstanding--;
      state.error = action.payload;
    },
  },
});

export const { saveQueued, writeRequested, saveWritten, saveFailed } = saveSlice.actions;

/** Saga command: write a waiting change now. */
export const flushRequested = createAction('save/flushRequested');
