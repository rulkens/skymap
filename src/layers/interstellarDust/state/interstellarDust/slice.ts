/** interstellarDust — the dust Layer's settings cluster. Its reducers arrive with the UI (Task 7). */

import { createSlice } from '@reduxjs/toolkit';

import { initialState } from './initialState';

export const interstellarDustSlice = createSlice({
  name: 'settings/interstellarDust',
  reducerPath: 'interstellarDust',
  initialState,
  reducers: {},
});
