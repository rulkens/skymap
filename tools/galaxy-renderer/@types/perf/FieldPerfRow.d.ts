/**
 * One pose's wall-clock ms/frame: `drops` are what each tier costs, `totalLast`
 * the closing 'all' run. `counts` are GPU calls per frame by label (`submit`,
 * `compute:<label>`, `render:<label>`), camera still and camera moving.
 */
export type FieldPerfRow = {
  readonly pose: string;
  readonly total: number;
  readonly drops: Record<'field' | 'young' | 'dustMap' | 'dig' | 'shells' | 'grain', number>;
  readonly fieldOff: number;
  readonly totalLast: number;
  readonly counts: Record<'rest' | 'moving', Record<string, number>>;
};
