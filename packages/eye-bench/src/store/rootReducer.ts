/** rootReducer — the bench store's single combine point. */
import { combineReducers } from '@reduxjs/toolkit';
import { foldsSlice } from '../state/folds/foldsSlice';
import { loadSlice } from '../state/load/loadSlice';
import { paramsSlice } from '../state/params/paramsSlice';

export const rootReducer = combineReducers({
  params: paramsSlice.reducer,
  load: loadSlice.reducer,
  folds: foldsSlice.reducer,
});
