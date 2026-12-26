import type { GalaxyCatalogId } from '../../../@types/GalaxyCatalogId';
import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { GalaxyPointDef } from '../../@types/GalaxyPointDef';
import { releaseResources } from '../../../../../services/gpu/resources/releaseResources';

/** Frees the catalog's GPU buffers and forgets it; a no-op for one never uploaded. */
export const unloadGalaxyCatalog: JobFn<GalaxyPointDef, [id: GalaxyCatalogId], void> = async (
  points,
  id,
) => {
  releaseResources(points.resources.uploaded, id);
};
