/**
 * filamentRenderer: the cosmic-web filament skeleton overlay. Each segment is one quad
 * instance the vertex shader expands into a thick screen-aligned ridge (native line topology
 * is 1 px wide), drawn additively into the HDR target with a per-frame fade block.
 */

import { vertexBuffer } from '../../../../services/gpu/resources/vertexBuffer';
import type { FilamentRenderer } from '../@types/FilamentRenderer';
import type { FilamentRendererOptions } from '../@types/FilamentRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { meshBuffers } from '../../../../services/gpu/resources/meshBuffers';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { UNIT_QUAD_INDICES, UNIT_QUAD_STRIP_CORNERS } from '../../../../services/gpu/lib/unitQuad';
import { FILAMENT_FADE_UNIFORMS } from './uniforms/filamentFadeUniforms';
import { FILAMENT_UNIFORMS } from './uniforms/filamentUniforms';
import { filamentPipeline } from './pipelines/filamentPipeline';

export function createFilamentRenderer(
  device: GPUDevice,
  opts: FilamentRendererOptions,
): FilamentRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'filaments',
      pipelines: { ridges: filamentPipeline(opts) },
      resources: {
        uniforms: uniformBuffer(FILAMENT_UNIFORMS.size),
        fade: uniformBuffer(FILAMENT_FADE_UNIFORMS.size),
        quad: meshBuffers({ positions: UNIT_QUAD_STRIP_CORNERS, indices: UNIT_QUAD_INDICES }),
        segments: vertexBuffer({ resizable: true }),
      },
    }),
  );
}
