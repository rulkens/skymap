import type { GalaxyCatalog } from '../../../../../../packages/shared/src/@types/data/galaxyCatalog/GalaxyCatalog';
import type { GalaxyCatalogId } from '../../../@types/GalaxyCatalogId';
import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { GalaxyPointDef } from '../../@types/GalaxyPointDef';
import type { GalaxyPointStats } from '../../@types/GalaxyPointStats';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { GALAXY_CATALOG_SOURCE_RECORD } from '../../../sources/galaxyCatalogSourceRecord';
import { GALAXY_SOURCE_LAYOUT } from '../../data/galaxySourceLayout.constants';
import { runTask } from '../../../../../services/taskPool/runTask';
import { footprintScale } from '../../../appearance/utils/footprintScale';
import { unloadGalaxyCatalog } from './unloadGalaxyCatalog';
import { resourcesFor } from '../../../../../services/gpu/resources/resourcesFor';
import { setBufferData } from '../../../../../services/gpu/resources/setBufferData';

/**
 * Bakes `galaxyCatalog` into a GPU vertex buffer for `id` and replaces any previous one.
 * `pickCode` is the code the SourceUniforms carry, never the catalog id. Parallel uploads of
 * one catalog are last-writer-wins and leak nothing: each reads the previous entry only after
 * its own bake resolves, so the later one destroys the earlier one's buffers. The bake runs
 * in the task pool, which clones the cloud: the picker and InfoCard keep the originals.
 */
export const uploadGalaxyCatalog: JobFn<
  GalaxyPointDef,
  [id: GalaxyCatalogId, galaxyCatalog: GalaxyCatalog, stats: GalaxyPointStats, pickCode: number],
  void
> = async (points, id, galaxyCatalog, stats, pickCode) => {
  const { device } = points;
  const { interleaved } = await runTask('pointBuffer', { cloud: galaxyCatalog, source: id, stats });
  await unloadGalaxyCatalog(points, id);

  const gpu = resourcesFor(device, points.resources.uploaded, id);
  setBufferData(device, gpu.vertex, interleaved);

  // Constant per source, so written once.
  const entry = GALAXY_CATALOG_SOURCE_RECORD[id];
  writeUniformBuffer(device, gpu.source, GALAXY_SOURCE_LAYOUT, {
    sourceCode: pickCode >>> 0,
    sbBoost: entry.sbBoost,
    falloffHalfMpc: entry.falloffHalfMpc,
    glowScale: footprintScale(id),
  });
};
