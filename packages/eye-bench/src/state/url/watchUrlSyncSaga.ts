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
import {
  flightStepped,
  orbitBy,
  panBy,
  resetCamera,
  resetGroup,
  setParam,
  zoomBy,
} from '../params/paramsSlice';

export function* watchUrlSyncSaga() {
  const edits = isAnyOf(setParam, orbitBy, panBy, zoomBy, resetCamera, flightStepped, resetGroup);
  yield* takeLatest(edits, function* () {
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
