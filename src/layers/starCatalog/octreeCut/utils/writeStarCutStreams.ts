import type { StarCatalogRenderer } from '../../survey/@types/StarCatalogRenderer';
import {
  CUT_STREAM_BYTES,
  LEAF_BLOCK_SHIFT,
  STREAM_BLOCK_SHIFT_WORD,
  STREAM_IS_BLOB_WORD,
  WORD_BYTES,
} from '../../../../services/gpu/octree/octreeCutLayout';

/**
 * Write the two constant stream uniforms (instances-per-entry shift, blob or not) the draw
 * bind groups read. Idempotent; runs at every catalog upload, before any draw reads them.
 */
export function writeStarCutStreams({ device, resources }: StarCatalogRenderer): void {
  const words = new Uint32Array(CUT_STREAM_BYTES / WORD_BYTES);
  words[STREAM_BLOCK_SHIFT_WORD] = LEAF_BLOCK_SHIFT;
  words[STREAM_IS_BLOB_WORD] = 0;
  device.queue.writeBuffer(resources.leafStream, 0, words);
  words[STREAM_BLOCK_SHIFT_WORD] = 0;
  words[STREAM_IS_BLOB_WORD] = 1;
  device.queue.writeBuffer(resources.aggregateStream, 0, words);
}
