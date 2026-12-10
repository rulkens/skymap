import type { RootState } from '../../store/types';

/**
 * selectDepositFreeze — whether the frozen-deposit path is in effect. Only at agent
 * deposit 0 is the deposit field the catalog's alone and so a fixed point the agents
 * cannot move; with any agent deposit the toggle is inert.
 */
export function selectDepositFreeze(s: RootState): boolean {
  return s.sim.freezeDeposit && s.sim.params.depositValue === 0;
}
