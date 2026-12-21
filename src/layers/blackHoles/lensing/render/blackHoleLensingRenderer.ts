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
import { scratch } from '../../../../services/gpu/resources/scratch';
import { textureSpec } from '../../../../services/gpu/resources/textureSpec';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { LUT_SAMPLE_COUNT } from '../data/blackHoleLensingLut';
import { BLACK_HOLE_LENSING_UNIFORMS } from '../data/blackHoleLensingUniforms';
import { BLACK_HOLE_LENSING_SAMPLER } from '../data/blackHoleLensingSampler';
import { buildSchwarzschildDeflectionLut } from '../utils/buildSchwarzschildDeflectionLut';
import { writeBlackHoleLensingLut } from '../utils/writeBlackHoleLensingLut';
import { blackHoleLensingPipeline } from './pipelines/blackHoleLensingPipeline';

export function createBlackHoleLensingRenderer(
  device: GPUDevice,
  opts: BlackHoleLensingRendererOptions,
): BlackHoleLensingRenderer {
  const renderer = createRenderer(
    device,
    rendererDef({
      label: 'blackHoleLensing',
      specs: { lens: blackHoleLensingPipeline(opts) },
      resources: {
        uniforms: uniformBuffer(
          'black-hole-lensing-uniform-buffer',
          BLACK_HOLE_LENSING_UNIFORMS.size,
        ),
        uniformWords: scratch(
          'black-hole-lensing-uniform-words',
          () => new Float32Array(BLACK_HOLE_LENSING_UNIFORMS.size / 4),
        ),
        lutTexture: textureSpec('black-hole-lensing-lut-texture', {
          format: 'r32float',
          dimension: '2d',
          size: { width: LUT_SAMPLE_COUNT, height: 1 },
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
        }),
        lut: scratch('black-hole-lensing-lut', () =>
          buildSchwarzschildDeflectionLut(LUT_SAMPLE_COUNT),
        ),
        sampler: BLACK_HOLE_LENSING_SAMPLER,
      },
    }),
  );
  writeBlackHoleLensingLut(device, renderer.resources.lutTexture, renderer.resources.lut);
  return renderer;
}
