/**
 * watchUrlSyncSaga — keeps the address bar equal to the parameter values (`replaceState`, no
 * history entries), so a link reproduces the view. Debounced: a drag fires every pointermove and
 * Safari rate-limits `replaceState`. Measurements are not in the link and do not wake it.
 */
import { isAnyOf } from '@reduxjs/toolkit';
import { delay, select, takeLatest } from 'typed-redux-saga';
import type { RootState } from '../../../@types/store/RootState';
import { URL_SYNC_DEBOUNCE_MS } from '../../data/eyeBench.constants';
import { paramsSearch } from '../../params/utils/paramsSearch';
import { orbitBy, panBy, resetCamera, setParam, zoomBy } from '../params/paramsSlice';

export function* watchUrlSyncSaga() {
  yield* takeLatest(isAnyOf(setParam, orbitBy, panBy, zoomBy, resetCamera), function* () {
    yield* delay(URL_SYNC_DEBOUNCE_MS);
    const values = yield* select((s: RootState) => s.params.values);
    const search = paramsSearch(values);
    window.history.replaceState(
      null,
      '',
      `${search === '' ? '' : `?${search}`}${window.location.hash}`,
    );
  });
}
