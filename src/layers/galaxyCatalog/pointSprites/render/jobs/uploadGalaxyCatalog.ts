import type { GalaxyCatalog } from '../../../../../../packages/shared/src/@types/data/galaxyCatalog/GalaxyCatalog';
import type { GalaxyCatalogId } from '../../../@types/GalaxyCatalogId';
import type { BuildRunner } from '../../@types/BuildRunner';
import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { GalaxyPointDef } from '../../@types/GalaxyPointDef';
import type { GalaxyPointStats } from '../../@types/GalaxyPointStats';
import { VIEW_SLOT_COUNT } from '../../../../../utils/gpu/createViewSlotUniformRing';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { GALAXY_CATALOG_SOURCE_RECORD } from '../../../sources/galaxyCatalogSourceRecord';
import { GALAXY_SOURCE_LAYOUT } from '../../data/galaxySourceLayout';
import { bakePointBufferInWorker } from '../../utils/bakePointBufferInWorker';
import { unloadGalaxyCatalog } from './unloadGalaxyCatalog';

/**
 * Bakes `galaxyCatalog` into a GPU vertex buffer for `id` and replaces any previous one.
 * `pickCode` is the code the SourceUniforms carry, never the catalog id. Parallel uploads of
 * one catalog are last-writer-wins and leak nothing: each reads the previous entry only after
 * its own bake resolves, so the later one destroys the earlier one's buffers. `buildRunner`
 * defaults to the worker bake; tests inject a synchronous one.
 */
export const uploadGalaxyCatalog: JobFn<
  GalaxyPointDef,
  [
    id: GalaxyCatalogId,
    galaxyCatalog: GalaxyCatalog,
    stats: GalaxyPointStats,
    pickCode: number,
    buildRunner?: BuildRunner,
  ],
  void
> = async (points, id, galaxyCatalog, stats, pickCode, buildRunner = bakePointBufferInWorker) => {
  const { device } = points;
  const { interleaved } = await buildRunner({ cloud: galaxyCatalog, source: id, stats });
  await unloadGalaxyCatalog(points, id);

  const vertexBuffer = device.createBuffer({
    label: `points-vertex-buffer-${id}`,
    size: interleaved.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(vertexBuffer, 0, interleaved);

  const fade = Array.from({ length: VIEW_SLOT_COUNT }, (_, slot) =>
    device.createBuffer({
      label: `points-fade-${id}-slot${slot}`,
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }),
  );

  // Constant per source, so written once.
  const sourceBuffer = device.createBuffer({
    label: `points-source-uniform-${id}`,
    size: GALAXY_SOURCE_LAYOUT.size,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const entry = GALAXY_CATALOG_SOURCE_RECORD[id];
  const source = new Float32Array(GALAXY_SOURCE_LAYOUT.size / 4);
  writeUniforms(GALAXY_SOURCE_LAYOUT, source, {
    sourceCode: pickCode >>> 0,
    sbBoost: entry.sbBoost,
    falloffHalfMpc: entry.falloffHalfMpc,
  });
  device.queue.writeBuffer(sourceBuffer, 0, source);

  points.resources.uploaded.set(id, {
    vertexBuffer,
    count: galaxyCatalog.count,
    fade,
    sourceBuffer,
  });
};
