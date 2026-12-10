/** A device limit below what the sim's kernels need (computeLimitShortfall). */
export type LimitShortfall = {
  readonly limit: string;
  readonly needed: number;
  readonly available: number;
};
