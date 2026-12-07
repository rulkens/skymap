/**
 * One pose's direction-cache costs, wall-clock ms per frame. `direct` is the
 * cache off; `hit` a served frame at rest; `look` a served frame while the
 * head turns about the fixed eye. `build*` are the frames that each submit one
 * build step of a rebuild after a move: `buildWorst` the costliest step, each
 * step's cost its median over five rebuilds; `buildWorstRaw` the worst single
 * frame of one rebuild (median of the five), to read beside `directWorstRaw`,
 * the same statistic over as many direct frames. `buildReadyFrames` counts from
 * the stop to the first served frame, settle included. `movingOff`/`movingOn`
 * orbit the eye with the cache off and on: they must agree, and `movingBuilt`
 * must be 0.
 */
export type FieldCachePerfRow = {
  readonly pose: string;
  readonly direct: number;
  readonly directLast: number;
  readonly movingOff: number;
  readonly movingOn: number;
  readonly movingBuilt: number;
  readonly hit: number;
  readonly look: number;
  readonly lookStayedReady: boolean;
  readonly buildMean: number;
  readonly buildWorst: number;
  readonly buildWorstRaw: number;
  readonly directWorstRaw: number;
  readonly buildSteps: number;
  readonly buildReadyFrames: number;
  readonly submitsHit: number;
  readonly submitsBuild: number;
  readonly cacheBytes: number;
};
