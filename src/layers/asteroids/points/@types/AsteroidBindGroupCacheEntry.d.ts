import type { AsteroidKeplerRows } from '../../kepler/@types/AsteroidKeplerRows';

/** The dot bind group and what it was built over; stale when either changes. */
export type AsteroidBindGroupCacheEntry = {
  readonly depthView: GPUTextureView;
  readonly rows: AsteroidKeplerRows;
  readonly group: GPUBindGroup;
};
