import { simSlice } from '../../src/state/sim/simSlice';

/**
 * One sample action per sim-slice case reducer. The mapped type is the exhaustiveness
 * check: a new reducer without a row here fails to compile, so every trigger-list test
 * built on this map has to classify it.
 */
export const SIM_ACTION_FIXTURES: {
  [K in keyof typeof simSlice.actions]: ReturnType<(typeof simSlice.actions)[K]>;
} = {
  setSimParam: simSlice.actions.setSimParam({ key: 'senseSpreadDeg', value: 99 }),
  setAgentCount: simSlice.actions.setAgentCount(2_000_000),
  setInitMode: simSlice.actions.setInitMode('uniform'),
  setRunning: simSlice.actions.setRunning(false),
  setSeed: simSlice.actions.setSeed(2),
  resetStepCount: simSlice.actions.resetStepCount(),
  incrementStep: simSlice.actions.incrementStep(),
  setFreezeDeposit: simSlice.actions.setFreezeDeposit(true),
  setWarmupSteps: simSlice.actions.setWarmupSteps(10),
  setStepsPerSecond: simSlice.actions.setStepsPerSecond(2.5),
  setWarmup: simSlice.actions.setWarmup({ done: 1, total: 60 }),
};
