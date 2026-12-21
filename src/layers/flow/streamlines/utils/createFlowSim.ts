import type { FlowSim } from '../@types/FlowSim';
import { createReseedLatch } from './createReseedLatch';

export function createFlowSim(): FlowSim {
  return {
    reseed: createReseedLatch(),
    lastMode: null,
    lastCount: null,
    phase: 0,
    frame: 0,
    lastNowMs: null,
  };
}
