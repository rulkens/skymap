import type { DepositFreeze } from '../../../@types/sim/DepositFreeze';
import type { RootState } from '../../store/types';

/**
 * selectDepositFreeze — the frozen-deposit request for the next step, or undefined for
 * the normal path. Only at agent deposit 0 is the deposit field the catalog's alone and
 * so a fixed point the agents cannot move; with any agent deposit the toggle is inert.
 */
export function selectDepositFreeze(s: RootState): DepositFreeze | undefined {
  if (!s.sim.freezeDeposit || s.sim.params.depositValue !== 0) return undefined;
  return { warmupSteps: s.sim.warmupSteps };
}
