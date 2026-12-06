/** One pose's wall-clock ms/frame: `drops` are what each tier costs, `totalLast` the closing 'all' run. */
export type FieldPerfRow = {
  readonly pose: string;
  readonly total: number;
  readonly drops: Record<'field' | 'young' | 'dustMap' | 'dig' | 'shells', number>;
  readonly fieldOff: number;
  readonly totalLast: number;
};
