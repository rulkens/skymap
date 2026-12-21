import type { GalaxyCatalogId } from '../../../@types/GalaxyCatalogId';
import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { GalaxyPointDef } from '../../@types/GalaxyPointDef';

/** Frees the catalog's GPU buffers and forgets it; a no-op for one never uploaded. */
export const unloadGalaxyCatalog: JobFn<GalaxyPointDef, [id: GalaxyCatalogId], void> = async (
  points,
  id,
) => {
  const stale = points.resources.uploaded.get(id);
  if (stale === undefined) return;
  stale.vertexBuffer.destroy();
  stale.sourceBuffer.destroy();
  for (const buffer of stale.fade) buffer.destroy();
  points.resources.uploaded.delete(id);
};
