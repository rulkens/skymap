/**
 * constellationRenderer: the true-3D constellation stick figures, a thin sibling of the
 * filament renderer (instanced quads, additive HDR target, a per-frame fade block) fed by the
 * static `ConstellationsArtifact`. `drawConstellations` re-expresses the cached absolute
 * endpoints camera-relative every frame, the `starPointsPass` precision seam: ~743 segments x
 * 32 B, trivially cheap.
 */

import type { ConstellationRenderer } from '../@types/ConstellationRenderer';
import type { ConstellationRendererOptions } from '../@types/ConstellationRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { dynamicBuffer } from '../../../../services/gpu/resources/dynamicBuffer';
import { meshBuffers } from '../../../../services/gpu/resources/meshBuffers';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { UNIT_QUAD_INDICES, UNIT_QUAD_STRIP_CORNERS } from '../../../../services/gpu/lib/unitQuad';
import { CONSTELLATION_UNIFORM_BYTES } from '../data/constellationUniforms';
import { constellationPipeline } from './pipelines/constellationPipeline';

const FADE_BYTES = 16;

export function createConstellationRenderer(
  device: GPUDevice,
  opts: ConstellationRendererOptions,
): ConstellationRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'constellations',
      specs: { lines: constellationPipeline(opts) },
      resources: {
        uniforms: uniformBuffer('constellations-uniform-buffer', CONSTELLATION_UNIFORM_BYTES),
        fade: uniformBuffer('constellations-fade-uniform', FADE_BYTES),
        uniformScratch: scratch(
          'constellations-uniform-scratch',
          () => new Float32Array(CONSTELLATION_UNIFORM_BYTES / 4),
        ),
        fadeScratch: scratch('constellations-fade-scratch', () => new Float32Array(FADE_BYTES / 4)),
        quad: meshBuffers('constellations-quad', [UNIT_QUAD_STRIP_CORNERS], UNIT_QUAD_INDICES),
        instances: dynamicBuffer('constellations-instance-buffer', GPUBufferUsage.VERTEX),
      },
    }),
  );
}
