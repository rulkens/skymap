import type { OctreeChunk } from '../../../../@types/octree/OctreeChunk';
import { uploadStarCutChunk } from '../../octreeCut/utils/uploadStarCutChunk';
import type { StarCatalogId } from '../../@types/StarCatalogId';
import { WORD_BYTES } from '../../../../services/gpu/octree/octreeCutLayout';
import type { StarCatalogRenderer } from '../@types/StarCatalogRenderer';
import type { StarColumns } from '../@types/StarColumns';
import type { StarSurveyLedger } from '../@types/StarSurveyLedger';
import { GPU_RECORD_WORDS, packStarGpuRecords } from './packStarGpuRecords';
import { starChunkHost } from './starChunkHost';

/** Land a chunk in `slot`: its records first, then the cut marks its roots resident. */
export function uploadStarChunk(
  { device, resources }: StarCatalogRenderer,
  surveys: StarSurveyLedger,
  source: StarCatalogId,
  slot: number,
  chunk: OctreeChunk<StarColumns>,
  hostSlot: number | null,
): void {
  const entry = surveys.get(source);
  const gpu = resources.sources.cache.get(source);
  if (entry === undefined || gpu === undefined || slot < 0 || slot >= entry.slots) {
    throw new Error(`starCatalogRenderer: no slot ${slot} for source ${source}`);
  }
  const { octree } = entry;
  const recordBase = octree.records.count + slot * octree.chunkCapacity;
  device.queue.writeBuffer(
    gpu.records,
    recordBase * GPU_RECORD_WORDS * WORD_BYTES,
    packStarGpuRecords(chunk.records),
  );
  uploadStarCutChunk(
    device,
    entry,
    gpu,
    resources.captureCuts.cache.get(source),
    slot,
    chunk,
    starChunkHost(entry, hostSlot),
  );
  entry.slotChunks[slot] = chunk;
}
