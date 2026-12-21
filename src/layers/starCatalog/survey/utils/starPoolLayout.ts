import type { OctreePoolLayout } from '../../../../@types/octree/OctreePoolLayout';
import type { StarSurveyEntry } from '../@types/StarSurveyEntry';

export function starPoolLayout({ octree, slots }: StarSurveyEntry): OctreePoolLayout {
  return {
    indexRecords: octree.records.count,
    chunkCapacity: octree.chunkCapacity,
    slots,
  };
}
