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
import { BLACK_HOLE_LENSING_SAMPLER } from '../data/blackHoleLensingSampler';
import { buildSchwarzschildDeflectionLut } from '../utils/buildSchwarzschildDeflectionLut';
import { writeBlackHoleLensingLut } from '../utils/writeBlackHoleLensingLut';
import { BLACK_HOLE_LENSING_UNIFORM_FLOATS } from './packBlackHoleLensingUniforms';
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
        // Sized off the packer's own float count, so a new struct field can't leave this
        // buffer one `writeBuffer` validation error short at runtime.
        uniforms: uniformBuffer(
          'black-hole-lensing-uniform-buffer',
          BLACK_HOLE_LENSING_UNIFORM_FLOATS * 4,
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
