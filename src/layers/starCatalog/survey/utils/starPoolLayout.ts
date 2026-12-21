import type { OctreePoolLayout } from '../../../../@types/octree/OctreePoolLayout';
import type { StarSourceGpu } from '../@types/StarSourceGpu';

export function starPoolLayout({ octree, slots }: StarSourceGpu): OctreePoolLayout {
  return {
    indexRecords: octree.records.count,
    chunkCapacity: octree.chunkCapacity,
    slots,
  };
}
