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

import type { GalaxyCatalogRecord } from '../@types/GalaxyCatalogRecord';
import type { GalaxyPointRenderer } from '../@types/GalaxyPointRenderer';
import type { GalaxyPointPipelineOptions } from '../@types/GalaxyPointPipelineOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { bufferSlot } from '../../../../services/gpu/resources/bufferSlot';
import { keyed } from '../../../../services/gpu/resources/keyed';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { VIEW_SLOT_COUNT } from '../../../../utils/gpu/createViewSlotUniformRing';
import { GALAXY_FADE_BYTES } from '../data/galaxyFadeBytes';
import { GALAXY_SOURCE_LAYOUT } from '../data/galaxySourceLayout';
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
        uniforms: uniformBuffer('points-uniform', bytes, VIEW_SLOT_COUNT),
        scratch: scratch('points-uniform-scratch', { floats: bytes / 4 }),
        fadeScratch: scratch('points-fade-scratch', { floats: GALAXY_FADE_BYTES / 4 }),
        uploaded: keyed(
          'points-catalogs',
          (id): GalaxyCatalogRecord => ({
            vertex: bufferSlot(`points-vertex-buffer-${id}`, GPUBufferUsage.VERTEX),
            fade: uniformBuffer(`points-fade-${id}`, GALAXY_FADE_BYTES, VIEW_SLOT_COUNT),
            source: uniformBuffer(`points-source-uniform-${id}`, GALAXY_SOURCE_LAYOUT.size),
          }),
        ),
      },
    }),
  );
}
