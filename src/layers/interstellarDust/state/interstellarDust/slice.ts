/** interstellarDust — the dust Layer's settings cluster and the reducers its two panel sections use. */

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { initialState } from './initialState';
import type { InterstellarDustSettings } from '../../@types/InterstellarDustSettings';
import type { InterstellarDustLook } from '../../@types/InterstellarDustLook';

export const interstellarDustSlice = createSlice({
  name: 'settings/interstellarDust',
  reducerPath: 'interstellarDust',
  initialState,
  reducers: {
    writeInterstellarDust: (
      dust,
      action: PayloadAction<Partial<Omit<InterstellarDustSettings, InterstellarDustLook>>>,
    ) => {
      Object.assign(dust, action.payload);
    },
    writeInterstellarDustLook: (
      dust,
      action: PayloadAction<{
        look: InterstellarDustLook;
        patch: Partial<InterstellarDustSettings[InterstellarDustLook]>;
      }>,
    ) => {
      Object.assign(dust[action.payload.look], action.payload.patch);
    },
  },
});

export const { writeInterstellarDust, writeInterstellarDustLook } = interstellarDustSlice.actions;
