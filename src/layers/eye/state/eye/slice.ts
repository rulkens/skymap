import { createSlice } from '@reduxjs/toolkit';

import { initialState } from './initialState';

export const eyeSlice = createSlice({
  name: 'settings/eye',
  reducerPath: 'eye',
  initialState,
  // No reducer: `setVisibility` writes the switches, the only fields.
  reducers: {},
});
