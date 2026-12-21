import type { StarCatalogId } from '../../@types/StarCatalogId';
import type { StarCatalogRenderer } from '../@types/StarCatalogRenderer';

/** Destroy a source's GPU buffers (records, cut live and capture); a later upload builds them afresh. */
export function releaseStarCatalog(
  { resources }: StarCatalogRenderer,
  source: StarCatalogId,
): void {
  const entry = resources.sources.get(source);
  if (entry === undefined) return;
  entry.recordsBuffer.destroy();
  entry.nodes.destroy();
  entry.slotRows.destroy();
  entry.live.buffers.forEach((buffer) => buffer.destroy());
  entry.capture?.buffers.forEach((buffer) => buffer.destroy());
  resources.sources.delete(source);
}
