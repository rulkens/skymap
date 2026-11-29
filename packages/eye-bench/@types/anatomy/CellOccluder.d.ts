import type { TriangleBvh } from '../mesh/TriangleBvh';

/** An opaque cell part a label's sight line may be stopped by, while its toggle is on. */
export type CellOccluder = {
  readonly partId: string;
  readonly bvh: TriangleBvh;
};
