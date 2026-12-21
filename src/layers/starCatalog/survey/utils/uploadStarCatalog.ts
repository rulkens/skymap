import type { Octree } from '../../../../@types/octree/Octree';
import type { OctreeChunk } from '../../../../@types/octree/OctreeChunk';
import { resourcesFor } from '../../../../services/gpu/resources/resourcesFor';
import {
  checkOctreePoolCaps,
  packOctreeCutNodes,
} from '../../../../services/gpu/octree/octreeCutLayout';
import type { StarCatalogId } from '../../@types/StarCatalogId';
import { writeStarCutStreams } from '../../octreeCut/utils/writeStarCutStreams';
import type { StarCatalogRenderer } from '../@types/StarCatalogRenderer';
import type { StarColumns } from '../@types/StarColumns';
import type { StarSurveyLedger } from '../@types/StarSurveyLedger';
import { packStarGpuRecords } from './packStarGpuRecords';
import { releaseStarCatalog } from './releaseStarCatalog';

/**
 * Commit a catalog, replacing the source's last one: its buffers on the renderer, its ledger in
 * `surveys`, with `slots` chunk slots (capped at the octree's chunk count). Returns the slots
 * built. Throws past a pool cap before anything is created or released.
 */
export function uploadStarCatalog(
  renderer: StarCatalogRenderer,
  surveys: StarSurveyLedger,
  source: StarCatalogId,
  octree: Octree<StarColumns>,
  slots: number,
): number {
  const { device, resources } = renderer;
  const poolSlots = Math.min(slots, octree.chunkCount);
  writeStarCutStreams(renderer);
  // `createBuffer({size:0})` is forbidden, and a degenerate bake (a `--limit` dev run) can leave no records.
  const empty = octree.records.count === 0;
  if (!empty) checkOctreePoolCaps(octree, poolSlots);
  releaseStarCatalog(renderer, surveys, source);
  if (empty) return poolSlots;

  const gpu = resourcesFor(device, resources.sources, source, { octree, slots: poolSlots });
  device.queue.writeBuffer(gpu.nodes, 0, packOctreeCutNodes(octree));
  device.queue.writeBuffer(gpu.records, 0, packStarGpuRecords(octree.records));
  surveys.set(source, {
    octree,
    slots: poolSlots,
    slotChunks: new Array<OctreeChunk<StarColumns> | null>(poolSlots).fill(null),
    pickSlotChunks: new Array<OctreeChunk<StarColumns> | null>(poolSlots).fill(null),
    live: { lastMs: null, skipped: false },
    capture: null,
  });
  return poolSlots;
}
