/**
 * stellarStreamsRenderer: the stream particles as instanced streak billboards, drawn once per
 * look per frame, each look through its own uniform block.
 */

import { vertexBuffer } from '../../../../services/gpu/resources/vertexBuffer';
import type { StellarStreamsRenderer } from '../@types/StellarStreamsRenderer';
import type { StellarStreamsRendererOptions } from '../@types/StellarStreamsRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { STELLAR_STREAMS_UNIFORMS } from './uniforms/stellarStreamsUniforms';
import { stellarStreamsPipeline } from './pipelines/stellarStreamsPipeline';

export function createStellarStreamsRenderer(
  device: GPUDevice,
  opts: StellarStreamsRendererOptions,
): StellarStreamsRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'stellarStreams',
      pipelines: { streaks: stellarStreamsPipeline(opts) },
      resources: {
        streakUniforms: uniformBuffer(STELLAR_STREAMS_UNIFORMS.size),
        hazeUniforms: uniformBuffer(STELLAR_STREAMS_UNIFORMS.size),
        particles: vertexBuffer({ resizable: true }),
      },
    }),
  );
}
