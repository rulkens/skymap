/**
 * galaxyPointRenderer: the catalog's galaxies as instanced billboard point sprites. Each point is
 * one 3-vertex triangle circumscribing the unit UV circle (`draw(3, N)`), which halves the vertex
 * and primitive work of a quad at ~2.5M instances; the fragment's r² > 1 discard keeps coverage
 * identical. The vertex stage reads `@builtin(vertex_index)` for the corner and the per-instance
 * record of `GALAXY_POINT_VERTEX_ATTRIBUTES` (`SLOTS_PER_GALAXY_POINT` floats, which the bake
 * writes). Catalogs arrive through `uploadGalaxyCatalog` into `resources.uploaded`, one entry per
 * source; each carries its own fade and SourceUniforms, whose `sourceCode` the shader composes with
 * `instance_index` into the packed identity `fsPick` writes.
 */

import type { GalaxyPointRenderer } from '../@types/GalaxyPointRenderer';
import type { GalaxyPointPipelineOptions } from '../@types/GalaxyPointPipelineOptions';
import type { GalaxyCatalogGpu } from '../@types/GalaxyCatalogGpu';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { registry } from '../../../../services/gpu/resources/registry';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformRing } from '../../../../services/gpu/resources/uniformRing';
import { GALAXY_POINT_UNIFORM_LAYOUT } from '../data/galaxyPointUniformLayout';
import { galaxyPointPipeline } from './pipelines/galaxyPointPipeline';

export function createGalaxyPointRenderer(
  device: GPUDevice,
  opts: GalaxyPointPipelineOptions,
): GalaxyPointRenderer {
  const bytes = GALAXY_POINT_UNIFORM_LAYOUT.size;
  return createRenderer(
    device,
    rendererDef({
      label: 'galaxy-points',
      specs: { points: galaxyPointPipeline(opts) },
      resources: {
        // One buffer per view slot: a sky-cubemap capture sweep draws several times (different
        // camera, one submit) and a recorded draw reads its buffer only at submit.
        uniforms: uniformRing('points-uniform', bytes),
        scratch: scratch('points-uniform-scratch', () => new Float32Array(bytes / 4)),
        uploaded: registry<string, GalaxyCatalogGpu>('points-catalogs'),
      },
    }),
  );
}
