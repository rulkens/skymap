import type { OctreeChunk } from '../../../../@types/octree/OctreeChunk';
import type { OctreeCutSource } from '../../octreeCut/@types/OctreeCutSource';
import type { Octree } from '../../../../@types/octree/Octree';
import type { StarColumns } from './StarColumns';

/** One committed catalog on the GPU: the octree cut's node table and states, plus the star records. */
export type StarSourceGpu = OctreeCutSource & {
  readonly octree: Octree<StarColumns>;
  /** The chunk each slot holds: the pick's pool index to ordinal map, and a host slot's rows. */
  readonly slotChunks: (OctreeChunk<StarColumns> | null)[];
  /** `slotChunks` at the last pick draw: a readback names what was drawn, not what landed since. */
  readonly pickSlotChunks: (OctreeChunk<StarColumns> | null)[];
  /** `packStarGpuRecords`' blob (`array<u32>`, two u32 per record). */
  readonly recordsBuffer: GPUBuffer;
  /** `@group(2)` bind group over `recordsBuffer`. */
  readonly recordsBindGroup: GPUBindGroup;
};
