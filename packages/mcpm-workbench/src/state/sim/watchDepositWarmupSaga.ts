/**
 * watchDepositWarmupSaga — the frozen-deposit warm-up lifecycle. Each trigger
 * (`restartsDepositWarmup`) cancels a running warm-up and starts over, or clears the
 * progress when the freeze is not in effect. Iterations go one at a time, each after the
 * GPU finished the last: queueing them all at once (~15 s of GPU work at the anchor box)
 * left every later step a silent no-op on macOS, with no WebGPU error. The frame loop
 * runs no sim step until the progress reads complete (`selectSimStepMode`).
 */
import { takeLatest, call, put, select, getContext } from 'typed-redux-saga';

import type { WorkbenchSagaContext } from '../../../@types/store/WorkbenchSagaContext';
import type { RootState } from '../../store/types';
import { warmupStepCount } from '../../sim/warmupStepCount';
import { restartsDepositWarmup } from './restartsDepositWarmup';
import { selectDepositFreeze } from './selectDepositFreeze';
import { setWarmup } from './simSlice';

function* warmUpWorker() {
  const resources = yield* getContext<WorkbenchSagaContext['resources']>('resources');
  const harness = resources?.harness;
  const s = yield* select((state: RootState) => state);
  if (!resources || !harness || !selectDepositFreeze(s)) {
    yield* put(setWarmup(null));
    return;
  }
  const total = warmupStepCount(s.sim.params.persistence);
  yield* put(setWarmup({ done: 0, total }));
  for (let done = 1; done <= total; done += 1) {
    // Disposed by a rebuild; the rebuild's own resetStepCount starts the next warm-up.
    if (resources.harness !== harness) return;
    harness.warmUpDeposit(s.sim.params);
    yield* call(() => harness.gpu.device.queue.onSubmittedWorkDone());
    yield* put(setWarmup({ done, total }));
  }
}

export function* watchDepositWarmupSaga() {
  yield* takeLatest(restartsDepositWarmup, warmUpWorker);
}
