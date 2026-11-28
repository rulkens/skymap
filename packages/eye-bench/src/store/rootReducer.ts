/** rootReducer — the bench store's single combine point. */
import { combineReducers } from '@reduxjs/toolkit';
import { loadSlice } from '../state/load/loadSlice';
import { paramsSlice } from '../state/params/paramsSlice';

export const rootReducer = combineReducers({
  params: paramsSlice.reducer,
  load: loadSlice.reducer,
});
