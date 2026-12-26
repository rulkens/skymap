import type { FlowSettings } from '../../@types/FlowSettings';
import type { FlowSim } from '../@types/FlowSim';

/**
 * Arms a reseed when `mode` or `count` differ from the previous call. The first call only
 * records: the field's own upload arms the first seed.
 */
export function reconcileFlowSim(sim: FlowSim, seed: Pick<FlowSettings, 'mode' | 'count'>): void {
  if (sim.lastMode !== null && (sim.lastMode !== seed.mode || sim.lastCount !== seed.count)) {
    sim.reseed.arm();
  }
  sim.lastMode = seed.mode;
  sim.lastCount = seed.count;
}
