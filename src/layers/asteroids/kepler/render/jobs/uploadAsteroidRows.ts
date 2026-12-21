import type { AsteroidCatalog } from '../../../catalog/@types/AsteroidCatalog';
import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { AsteroidKeplerDef } from '../../@types/AsteroidKeplerDef';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { ASTEROID_DRAW_ARGS } from '../../data/asteroidDrawArgs';
import { ASTEROID_KEPLER_LAYOUT } from '../layouts/asteroidKeplerLayout';
import { clearAsteroidRows } from './clearAsteroidRows';
import { gpuBuffer } from '../../../../../services/gpu/resources/gpuBuffer';

/** Replaces the solver's rows with `catalog`'s: the element columns, and the empty kept list the compute fills. */
export const uploadAsteroidRows: JobFn<
  AsteroidKeplerDef,
  [catalog: AsteroidCatalog],
  void
> = async (solver, catalog) => {
  const { device } = solver;
  await clearAsteroidRows(solver);
  const storage = (label: string, data: Float32Array | Uint32Array): GPUBuffer =>
    gpuBuffer(device, label, GPUBufferUsage.STORAGE, data);
  const elementsA = storage('asteroid-elements-a', catalog.elementsA);
  const elementsB = storage('asteroid-elements-b', catalog.elementsB);
  const extra = storage('asteroid-extra', catalog.extra);
  const visible = gpuBuffer(device, 'asteroid-visible', GPUBufferUsage.STORAGE, catalog.count * 16);
  const visibleTags = gpuBuffer(
    device,
    'asteroid-visible-tags',
    GPUBufferUsage.STORAGE,
    catalog.count * 4,
  );
  const draws = gpuBuffer(
    device,
    'asteroid-draws',
    GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT,
    ASTEROID_DRAW_ARGS,
  );
  const computeGroup = device.createBindGroup({
    label: 'asteroid-kepler-bg',
    layout: bindGroupLayout(device, ASTEROID_KEPLER_LAYOUT),
    entries: [
      { binding: 0, resource: { buffer: solver.resources.uniforms } },
      { binding: 1, resource: { buffer: elementsA } },
      { binding: 2, resource: { buffer: elementsB } },
      { binding: 3, resource: { buffer: extra } },
      { binding: 4, resource: { buffer: visible } },
      { binding: 5, resource: { buffer: visibleTags } },
      { binding: 6, resource: { buffer: draws } },
    ],
  });
  solver.resources.rows.set('rows', {
    count: catalog.count,
    epochJd: catalog.epochJd,
    elementsA,
    elementsB,
    extra,
    visible,
    visibleTags,
    draws,
    computeGroup,
  });
};
