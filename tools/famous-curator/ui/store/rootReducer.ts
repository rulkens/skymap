import { combineReducers } from '@reduxjs/toolkit';
import { documentSlice } from '../state/document/documentSlice';
import { listSlice } from '../state/list/listSlice';
import { saveSlice } from '../state/save/saveSlice';
import { selectionSlice } from '../state/selection/selectionSlice';
import { subjectSlice } from '../state/subject/subjectSlice';
import { viewSlice } from '../state/view/viewSlice';

export const rootReducer = combineReducers({
  list: listSlice.reducer,
  subject: subjectSlice.reducer,
  document: documentSlice.reducer,
  selection: selectionSlice.reducer,
  view: viewSlice.reducer,
  save: saveSlice.reducer,
});
