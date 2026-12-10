import type { AgentInitMode } from './AgentInitMode';
import type { DepositWarmup } from './DepositWarmup';
import type { McpmParams } from './McpmParams';

/**
 * SimSlice — the live MCPM knobs plus run lifecycle. `params` is read by the
 * harness every frame with no rebuild. Reset/clear-trace/export/scfd are no
 * longer state here: they're plain `createAction`s in `state/commands.ts`
 * that a saga (Tasks 7/8) `takeEvery`/`takeLeading`s directly.
 */
export type SimSlice = {
  readonly params: McpmParams;
  readonly agentCount: number;
  readonly initMode: AgentInitMode;
  readonly running: boolean;
  readonly stepCount: number;
  readonly seed: number;
  /**
   * Run on a frozen, pre-converged deposit field, which skips the deposit blur each
   * step. Takes effect only at agent deposit 0, see `selectDepositFreeze`.
   */
  readonly freezeDeposit: boolean;
  /** Deposit-only iterations the frozen field converges over; persistence^n is what's left. */
  readonly warmupSteps: number;
  /** The held field's warm-up, written by watchDepositWarmupSaga alone; null while the freeze is off. */
  readonly warmup: DepositWarmup | null;
  /** Viewport's rolling average of sim steps per second; 0 = not measured (paused or just started). */
  readonly stepsPerSecond: number;
};
