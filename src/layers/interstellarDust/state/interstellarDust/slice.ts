/** interstellarDust — the dust Layer's settings cluster and the reducers its two panel sections use;
 * each nested cluster is patched by its own reducer, so a flat write never replaces one. */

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
      action: PayloadAction<
        Partial<Omit<InterstellarDustSettings, InterstellarDustLook | 'extinction'>>
      >,
    ) => {
      Object.assign(dust, action.payload);
    },
    writeInterstellarDustExtinction: (
      dust,
      action: PayloadAction<Partial<InterstellarDustSettings['extinction']>>,
    ) => {
      Object.assign(dust.extinction, action.payload);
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

export const { writeInterstellarDust, writeInterstellarDustExtinction, writeInterstellarDustLook } =
  interstellarDustSlice.actions;
