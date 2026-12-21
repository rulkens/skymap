/**
 * stellarStreamsRenderer: the stream particles as instanced streak billboards, drawn once per
 * look per frame, each look through its own uniform block.
 */

import type { StellarStreamsRenderer } from '../@types/StellarStreamsRenderer';
import type { StellarStreamsRendererOptions } from '../@types/StellarStreamsRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { dynamicBuffer } from '../../../../services/gpu/resources/dynamicBuffer';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { STELLAR_STREAMS_UNIFORM_BYTES } from '../data/stellarStreamsUniforms';
import { stellarStreamsPipeline } from './pipelines/stellarStreamsPipeline';

export function createStellarStreamsRenderer(
  device: GPUDevice,
  opts: StellarStreamsRendererOptions,
): StellarStreamsRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'stellarStreams',
      specs: { streaks: stellarStreamsPipeline(opts) },
      resources: {
        streakUniforms: uniformBuffer(
          'stellar-streams-uniforms-streak',
          STELLAR_STREAMS_UNIFORM_BYTES,
        ),
        hazeUniforms: uniformBuffer('stellar-streams-uniforms-haze', STELLAR_STREAMS_UNIFORM_BYTES),
        scratch: scratch(
          'stellar-streams-scratch',
          () => new Float32Array(STELLAR_STREAMS_UNIFORM_BYTES / 4),
        ),
        particles: dynamicBuffer('stellar-streams-instances', GPUBufferUsage.VERTEX),
      },
    }),
  );
}
