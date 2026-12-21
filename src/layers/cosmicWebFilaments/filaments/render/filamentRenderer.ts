/**
 * filamentRenderer: the cosmic-web filament skeleton overlay. Each segment is one quad
 * instance the vertex shader expands into a thick screen-aligned ridge (native line topology
 * is 1 px wide), drawn additively into the HDR target with a per-frame fade block.
 */

import type { FilamentRenderer } from '../@types/FilamentRenderer';
import type { FilamentRendererOptions } from '../@types/FilamentRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { dynamicBuffer } from '../../../../services/gpu/resources/dynamicBuffer';
import { meshBuffers } from '../../../../services/gpu/resources/meshBuffers';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { UNIT_QUAD_INDICES, UNIT_QUAD_STRIP_CORNERS } from '../../../../services/gpu/lib/unitQuad';
import { FILAMENT_FADE_UNIFORMS } from '../data/filamentFadeUniforms';
import { FILAMENT_UNIFORMS } from '../data/filamentUniforms';
import { filamentPipeline } from './pipelines/filamentPipeline';

export function createFilamentRenderer(
  device: GPUDevice,
  opts: FilamentRendererOptions,
): FilamentRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'filaments',
      specs: { ridges: filamentPipeline(opts) },
      resources: {
        uniforms: uniformBuffer('filaments-uniform-buffer', FILAMENT_UNIFORMS.size),
        fade: uniformBuffer('filaments-fade-uniform', FILAMENT_FADE_UNIFORMS.size),
        uniformScratch: scratch(
          'filaments-uniform-scratch',
          () => new Float32Array(FILAMENT_UNIFORMS.size / 4),
        ),
        fadeScratch: scratch(
          'filaments-fade-scratch',
          () => new Float32Array(FILAMENT_FADE_UNIFORMS.size / 4),
        ),
        quad: meshBuffers('filaments-quad', [UNIT_QUAD_STRIP_CORNERS], UNIT_QUAD_INDICES),
        segments: dynamicBuffer('filaments-instance-buffer', GPUBufferUsage.VERTEX),
      },
    }),
  );
}
