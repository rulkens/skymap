/**
 * AgentSort — the counting sort that reorders the running agents into the raster order of
 * their grid bricks, so propagate's grid accesses stay local. Built once per harness: the
 * box and the row range are fixed for its life.
 */
export type AgentSort = {
  /** Re-sorts rows [nDataPoints, runCount) into raster brick order; rows outside the range stay put. */
  encode(encoder: GPUCommandEncoder): void;
  /** Destroys its uniform and block-sum buffers only; the lanes and tables are GridBuffers'. */
  destroy(): void;
};
