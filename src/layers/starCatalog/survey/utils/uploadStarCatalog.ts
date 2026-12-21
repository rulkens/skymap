import type { Octree } from '../../../../@types/octree/Octree';
import type { OctreeChunk } from '../../../../@types/octree/OctreeChunk';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { createResource } from '../../../../services/gpu/resources/createResource';
import { storageBuffer } from '../../../../services/gpu/resources/storageBuffer';
import { WORD_BYTES } from '../../../../services/gpu/octree/octreeCutLayout';
import type { StarCatalogId } from '../../@types/StarCatalogId';
import { createStarCutSource } from '../../octreeCut/utils/createStarCutSource';
import { starCutStreams } from '../../octreeCut/utils/starCutStreams';
import { writeStarCutStreams } from '../../octreeCut/utils/writeStarCutStreams';
import type { StarCatalogRenderer } from '../@types/StarCatalogRenderer';
import type { StarColumns } from '../@types/StarColumns';
import { STAR_RECORDS_LAYOUT } from '../render/layouts/starRecordsLayout';
import { GPU_RECORD_WORDS, packStarGpuRecords } from './packStarGpuRecords';
import { releaseStarCatalog } from './releaseStarCatalog';

const GPU_RECORD_BYTES = GPU_RECORD_WORDS * WORD_BYTES;

/**
 * Commit a catalog to the GPU, replacing the source's last one: its cut buffers and records,
 * with `slots` chunk slots (capped at the octree's chunk count). Returns the slots built.
 * Throws past a pool cap before anything is created or released.
 */
export function uploadStarCatalog(
  renderer: StarCatalogRenderer,
  source: StarCatalogId,
  octree: Octree<StarColumns>,
  slots: number,
): number {
  const { device, resources } = renderer;
  const poolSlots = Math.min(slots, octree.chunkCount);
  writeStarCutStreams(renderer);
  const cut = createStarCutSource(device, source, octree, poolSlots, starCutStreams(renderer));
  releaseStarCatalog(renderer, source);
  // `createBuffer({size:0})` is forbidden, and a degenerate bake (a `--limit` dev run) can leave no records.
  if (cut === null) return poolSlots;

  const recordsBuffer = createResource(
    device,
    storageBuffer(
      `star-catalog-records-${source}`,
      (octree.records.count + poolSlots * octree.chunkCapacity) * GPU_RECORD_BYTES,
    ),
  );
  device.queue.writeBuffer(recordsBuffer, 0, packStarGpuRecords(octree.records));
  resources.sources.set(source, {
    ...cut,
    octree,
    slotChunks: new Array<OctreeChunk<StarColumns> | null>(poolSlots).fill(null),
    pickSlotChunks: new Array<OctreeChunk<StarColumns> | null>(poolSlots).fill(null),
    recordsBuffer,
    recordsBindGroup: device.createBindGroup({
      label: `star-catalog-records-bg-${source}`,
      layout: bindGroupLayout(device, STAR_RECORDS_LAYOUT),
      entries: [{ binding: 0, resource: { buffer: recordsBuffer } }],
    }),
  });
  return poolSlots;
}
