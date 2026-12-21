import type { GalaxyCatalogId } from '../../../@types/GalaxyCatalogId';
import type { GalaxyPointRenderer } from '../../@types/GalaxyPointRenderer';

/** Frees the catalog's GPU buffers and forgets it; a no-op for one never uploaded. */
export async function unloadGalaxyCatalog(
  points: GalaxyPointRenderer,
  id: GalaxyCatalogId,
): Promise<void> {
  const stale = points.resources.catalogs.get(id);
  if (stale === undefined) return;
  stale.vertexBuffer.destroy();
  stale.sourceBuffer.destroy();
  for (const buffer of stale.fade) buffer.destroy();
  points.resources.catalogs.delete(id);
}
