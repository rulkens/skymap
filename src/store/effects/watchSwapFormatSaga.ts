/**
 * watchSwapFormatSaga — applies the display-driven swap-chain format on both
 * `setHdrEnabled` and `engineHdrCapabilityChanged`: capability can drop with
 * the setting untouched (an SDR-monitor move) — a settings-only watch misses it.
 *
 * No payload guard: both triggers are meaningful, and the no-op-if-unchanged
 * guard lives in `applySwapFormat`. The store (`selectDesiredSwapFormat`) is the
 * source of truth for the wanted format; the engine re-reads it to drop stale builds.
 */

import { takeEvery, getContext, select } from 'typed-redux-saga';

import { setHdrEnabled } from '../../state/settings/core/hdrSlice';
import { engineHdrCapabilityChanged } from '../../state/engine/engineSlice';
import { selectDesiredSwapFormat } from '../../state/engine/selectors';
import type { ReconcileEffects } from './ReconcileEffects';

function* applyDesiredSwapFormat() {
  const desired = yield* select(selectDesiredSwapFormat);

  const fx = yield* getContext<ReconcileEffects>('reconcile');
  fx.applySwapFormat(desired);
}

export function* watchSwapFormatSaga() {
  yield* takeEvery(setHdrEnabled, applyDesiredSwapFormat);
  yield* takeEvery(engineHdrCapabilityChanged, applyDesiredSwapFormat);
}
