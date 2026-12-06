/** interstellarDust — the dust Layer's settings cluster and the reducers its two panel sections use. */

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { initialState } from './initialState';
import type { InterstellarDustSettings } from '../../@types/InterstellarDustSettings';

export const interstellarDustSlice = createSlice({
  name: 'settings/interstellarDust',
  reducerPath: 'interstellarDust',
  initialState,
  reducers: {
    writeInterstellarDust: (
      dust,
      action: PayloadAction<Partial<Omit<InterstellarDustSettings, 'glow'>>>,
    ) => {
      Object.assign(dust, action.payload);
    },
    writeInterstellarDustGlow: (
      dust,
      action: PayloadAction<Partial<InterstellarDustSettings['glow']>>,
    ) => {
      Object.assign(dust.glow, action.payload);
    },
  },
});

export const { writeInterstellarDust, writeInterstellarDustGlow } = interstellarDustSlice.actions;
