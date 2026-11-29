/** rootReducer — the bench store's single combine point. */
import { combineReducers } from '@reduxjs/toolkit';
import { cellSlice } from '../state/cell/cellSlice';
import { coverSlice } from '../state/cover/coverSlice';
import { foldsSlice } from '../state/folds/foldsSlice';
import { loadSlice } from '../state/load/loadSlice';
import { paramsSlice } from '../state/params/paramsSlice';
import { scaleSlice } from '../state/scale/scaleSlice';

export const rootReducer = combineReducers({
  params: paramsSlice.reducer,
  load: loadSlice.reducer,
  folds: foldsSlice.reducer,
  scale: scaleSlice.reducer,
  cover: coverSlice.reducer,
  cell: cellSlice.reducer,
});
