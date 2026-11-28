/**
 * watchFoldsSaga — the panel's open sections and groups survive a reload. The one place the bench
 * touches localStorage: it reads the saved flags once, as the store starts and before the first
 * render, and writes them on every fold. Storage that throws (blocked, private mode, full) leaves
 * the defaults and the panel working.
 */
import { put, select, takeEvery } from 'typed-redux-saga';
import type { RootState } from '../../../@types/store/RootState';
import { FOLDS_STORAGE_KEY } from '../../data/foldsStorageKey.constant';
import { parseSavedFolds } from '../../utils/folds/parseSavedFolds';
import { foldsRestored, foldToggled } from './foldsSlice';

export function* watchFoldsSaga() {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(FOLDS_STORAGE_KEY);
  } catch {
    // Unreadable storage: the defaults stand.
  }
  const saved = parseSavedFolds(raw);
  if (Object.keys(saved).length > 0) yield* put(foldsRestored(saved));

  yield* takeEvery(foldToggled, function* () {
    const open = yield* select((s: RootState) => s.folds.open);
    try {
      localStorage.setItem(FOLDS_STORAGE_KEY, JSON.stringify(open));
    } catch {
      // Unwritable storage: the fold holds for this visit only.
    }
  });
}
