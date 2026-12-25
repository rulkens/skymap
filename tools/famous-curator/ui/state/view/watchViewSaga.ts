import { select, takeEvery } from 'typed-redux-saga';
import type { TraceRootState } from '../../../@types/trace/TraceRootState';
import { VIEW_SETTINGS_KEY } from '../../trace/data/viewSettingsKey.constant';
import { settingsChanged } from './viewSlice';

function* storeSettingsSaga() {
  const settings = yield* select((s: TraceRootState) => s.view.settings);
  localStorage.setItem(VIEW_SETTINGS_KEY, JSON.stringify(settings));
}

export function* watchViewSaga() {
  yield* takeEvery(settingsChanged, storeSettingsSaga);
}
