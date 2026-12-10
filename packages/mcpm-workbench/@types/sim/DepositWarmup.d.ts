/**
 * DepositWarmup — progress of the frozen-deposit warm-up, in deposit-only iterations.
 * Complete when `done === total`; only then may frozen steps run (`selectSimStepMode`).
 */
export type DepositWarmup = {
  readonly done: number;
  readonly total: number;
};
