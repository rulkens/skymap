import type { Action } from '@reduxjs/toolkit';
import { resetStepCount, setFreezeDeposit, setSimParam, setWarmupSteps } from './simSlice';

/**
 * restartsDepositWarmup — the actions after which the held deposit field may no longer
 * match the store. At agent deposit 0 the field depends only on persistence, the catalog
 * and the box; `resetStepCount` is put after both a reset and a rebuild, which clear it.
 * `depositValue` switches the freeze in and out of effect.
 */
export function restartsDepositWarmup(action: Action): boolean {
  if (setSimParam.match(action)) {
    return action.payload.key === 'persistence' || action.payload.key === 'depositValue';
  }
  return (
    setFreezeDeposit.match(action) || setWarmupSteps.match(action) || resetStepCount.match(action)
  );
}
