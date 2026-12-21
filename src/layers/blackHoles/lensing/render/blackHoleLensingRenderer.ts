/**
 * blackHoleLensingRenderer — the black-hole lens pass: one fullscreen-triangle draw per view
 * classifying capture/escape/annulus rays against the deflection LUT and the sky cubemap.
 * Boot-eager: the LUT build and its 2 KB texture are a one-off cost, unlike the 50 MB
 * `sky-cubemap` target, which is lazy.
 */

import type { BlackHoleLensingRenderer } from '../@types/BlackHoleLensingRenderer';
import type { BlackHoleLensingRendererOptions } from '../@types/BlackHoleLensingRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { textureSpec } from '../../../../services/gpu/resources/textureSpec';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { LUT_SAMPLE_COUNT } from '../data/blackHoleLensingLut.constants';
import { BLACK_HOLE_LENSING_UNIFORMS } from './uniforms/blackHoleLensingUniforms';
import { BLACK_HOLE_LENSING_SAMPLER } from './samplers/blackHoleLensingSampler';
import { buildSchwarzschildDeflectionLut } from '../utils/buildSchwarzschildDeflectionLut';
import { blackHoleLensingLutTexels } from '../utils/blackHoleLensingLutTexels';
import { blackHoleLensingPipeline } from './pipelines/blackHoleLensingPipeline';

export function createBlackHoleLensingRenderer(
  device: GPUDevice,
  opts: BlackHoleLensingRendererOptions,
): BlackHoleLensingRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'blackHoleLensing',
      pipelines: { lens: blackHoleLensingPipeline(opts) },
      resources: {
        uniforms: uniformBuffer(
          'black-hole-lensing-uniform-buffer',
          BLACK_HOLE_LENSING_UNIFORMS.size,
        ),
        lutTexture: textureSpec(
          'black-hole-lensing-lut-texture',
          {
            format: 'r32float',
            dimension: '2d',
            size: { width: LUT_SAMPLE_COUNT, height: 1 },
            usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
          },
          {
            bytes: blackHoleLensingLutTexels(buildSchwarzschildDeflectionLut(LUT_SAMPLE_COUNT)),
            bytesPerRow: LUT_SAMPLE_COUNT * Float32Array.BYTES_PER_ELEMENT,
          },
        ),
        sampler: BLACK_HOLE_LENSING_SAMPLER,
      },
    }),
  );
}
