/**
 * DepositFreeze — the frozen-deposit spike's request for one `McpmHarness.step`: run on a
 * deposit field converged by `warmupSteps` deposit-only iterations, without the blur.
 * Valid only at agent deposit 0, where the catalog alone feeds the field.
 */
export type DepositFreeze = {
  readonly warmupSteps: number;
};
