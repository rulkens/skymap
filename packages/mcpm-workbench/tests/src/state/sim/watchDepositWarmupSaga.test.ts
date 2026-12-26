/**
 * watchDepositWarmupSaga — which actions restart the warm-up, and that a restart or a
 * freeze turned off really stops the old one: two warm-ups interleaving on one deposit
 * field would leave it half-converged with the progress reading complete.
 */
import { configureStore, type Action } from '@reduxjs/toolkit';
import createSagaMiddleware from 'redux-saga';
import { describe, expect, it, vi } from 'vitest';
import type { McpmHarness } from '../../../../@types/sim/McpmHarness';
import type { RenderResources } from '../../../../@types/render/RenderResources';
import { warmupStepCount } from '../../../../src/sim/warmupStepCount';
import { restartsDepositWarmup } from '../../../../src/state/sim/restartsDepositWarmup';
import { selectSimStepMode } from '../../../../src/state/sim/selectSimStepMode';
import {
  defaultSimSlice,
  resetStepCount,
  setFreezeDeposit,
  setSimParam,
  simSlice,
} from '../../../../src/state/sim/simSlice';
import { watchDepositWarmupSaga } from '../../../../src/state/sim/watchDepositWarmupSaga';
import { rootReducer } from '../../../../src/store/rootReducer';
import { SIM_ACTION_FIXTURES } from '../../../fixtures/simActionFixtures';

// What the held field converged for, plus whether the freeze is in effect at all.
function warmupInputsOf(sim: typeof defaultSimSlice) {
  const { persistence, depositValue } = sim.params;
  return { persistence, depositValue, freezeDeposit: sim.freezeDeposit };
}

describe('restartsDepositWarmup', () => {
  const actions: Action[] = [
    ...Object.values(SIM_ACTION_FIXTURES),
    setSimParam({ key: 'persistence', value: 0.7 }),
    setSimParam({ key: 'depositValue', value: 0.005 }),
  ];
  for (const action of actions) {
    it(`${action.type}: restarts iff it moves a warm-up input or restarts the sim`, () => {
      const next = simSlice.reducer(defaultSimSlice, action);
      const moved =
        JSON.stringify(warmupInputsOf(next)) !== JSON.stringify(warmupInputsOf(defaultSimSlice));
      expect(restartsDepositWarmup(action)).toBe(moved || resetStepCount.match(action));
    });
  }
});

function setup() {
  const gpuDone: (() => void)[] = [];
  const warmUpDeposit = vi.fn();
  const harness = {
    warmUpDeposit,
    gpu: {
      device: { queue: { onSubmittedWorkDone: () => new Promise<void>((r) => gpuDone.push(r)) } },
    },
  } as unknown as McpmHarness;
  const resources: RenderResources = {
    gpu: null,
    harness,
    built: null,
    graph: null,
    previewBuffer: null,
    epoch: 0,
  };
  const saga = createSagaMiddleware({ context: { resources } });
  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefault) =>
      getDefault({ serializableCheck: false, immutableCheck: false }).concat(saga),
  });
  saga.run(watchDepositWarmupSaga);
  // Finishes the oldest submitted iteration, then lets the saga run on.
  const finishGpuWork = async (): Promise<void> => {
    gpuDone.shift()?.();
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { store, warmUpDeposit, gpuDone, finishGpuWork };
}

describe('watchDepositWarmupSaga', () => {
  it('a persistence change mid-warm-up starts over, and only the new warm-up runs on', async () => {
    const before = warmupStepCount(defaultSimSlice.params.persistence);
    const after = warmupStepCount(0.7);
    const { store, warmUpDeposit, gpuDone, finishGpuWork } = setup();
    store.dispatch(setFreezeDeposit(true));
    await finishGpuWork();
    expect(store.getState().sim.warmup).toEqual({ done: 1, total: before });

    store.dispatch(setSimParam({ key: 'persistence', value: 0.7 }));
    expect(store.getState().sim.warmup).toEqual({ done: 0, total: after });
    while (gpuDone.length > 0) await finishGpuWork();

    expect(warmUpDeposit).toHaveBeenCalledTimes(2 + after);
    expect(warmUpDeposit.mock.calls.at(-1)?.[0].persistence).toBe(0.7);
    expect(store.getState().sim.warmup).toEqual({ done: after, total: after });
    expect(selectSimStepMode(store.getState())).toBe('frozen');
  });

  it('turning the freeze off stops the warm-up and clears its progress', async () => {
    const { store, warmUpDeposit, gpuDone, finishGpuWork } = setup();
    store.dispatch(setFreezeDeposit(true));
    store.dispatch(setFreezeDeposit(false));
    while (gpuDone.length > 0) await finishGpuWork();

    expect(warmUpDeposit).toHaveBeenCalledTimes(1);
    expect(store.getState().sim.warmup).toBeNull();
    expect(selectSimStepMode(store.getState())).toBe('normal');
  });
});
