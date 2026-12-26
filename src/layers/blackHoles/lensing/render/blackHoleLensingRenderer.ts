import type { BlackHoleLensingRenderer } from '../@types/BlackHoleLensingRenderer';
import type { BlackHoleLensingRendererOptions } from '../@types/BlackHoleLensingRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { textureSpec } from '../../../../services/gpu/resources/textureSpec';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { LUT_SAMPLE_COUNT } from '../data/blackHoleLensingLut.constants';
import { BLACK_HOLE_LENSING_UNIFORMS } from './uniforms/blackHoleLensingUniforms';
import { BLACK_HOLE_LENSING_SAMPLER } from './samplers/blackHoleLensingSampler';
import { blackHoleLensingPipeline } from './pipelines/blackHoleLensingPipeline';

/**
 * blackHoleLensingRenderer — the black-hole lens pass: one fullscreen-triangle draw per view
 * classifying capture/escape/annulus rays against the deflection LUT and the sky cubemap.
 * The 2 KB LUT texture is created empty; the `blackHoleLut`
 * asset row fills it (`uploadBlackHoleLensingLut`) and the pass draws only after that commit.
 */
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
        uniforms: uniformBuffer(BLACK_HOLE_LENSING_UNIFORMS.size),
        lutTexture: textureSpec({
          format: 'r32float',
          dimension: '2d',
          size: { width: LUT_SAMPLE_COUNT, height: 1 },
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
        }),
        sampler: BLACK_HOLE_LENSING_SAMPLER,
      },
    }),
  );
}
