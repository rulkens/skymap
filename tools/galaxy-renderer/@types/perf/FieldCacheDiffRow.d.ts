/**
 * One pose's acceptance diff, cache off against cache on within one page
 * session: absolute difference of the 8-bit tone-mapped frames, over the
 * colour channels, in 1/255 steps.
 */
export type FieldCacheDiffRow = {
  readonly pose: string;
  readonly mean: number;
  readonly p999: number;
  readonly max: number;
  readonly pass: boolean;
  readonly off: string;
  readonly on: string;
  readonly diff16: string;
};
