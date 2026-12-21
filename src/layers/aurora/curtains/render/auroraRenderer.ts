import type { AuroraRenderer } from '../@types/AuroraRenderer';
import type { AuroraRendererOptions } from '../@types/AuroraRendererOptions';
import {
  BLUE_NOISE_MASK_SIZE,
  BLUE_NOISE_MASK_SLICES,
} from '../../../../data/volume/blueNoiseMask';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { storageBuffer } from '../../../../services/gpu/resources/storageBuffer';
import { textureSpec } from '../../../../services/gpu/resources/textureSpec';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { SCATTERING_PARAMS_LAYOUT } from '../../../body/atmosphere/data/atmosphereStructLayouts.constants';
import { TRANSMITTANCE_LUT_SIZE } from '../../../body/atmosphere/data/lutSizes.constants';
import { OVAL_GRID_HEIGHT, OVAL_GRID_WIDTH } from '../../oval/data/ovalGrid.constants';
import { CURTAIN_FLIPBOOK } from '../data/curtainFlipbook.constants';
import { DEPOSITION_PROFILE } from '../data/depositionProfile.constants';
import { earthScatteringParams } from '../utils/earthScatteringParams';
import { heightProfileTexels } from '../utils/heightProfileTexels';
import { auroraMarchPipeline } from './pipelines/auroraMarchPipeline';
import { EARTH_TRANSMITTANCE_PIPELINE } from './pipelines/earthTransmittancePipeline';
import { AURORA_UNIFORMS } from './uniforms/auroraUniforms';

/**
 * auroraRenderer: a fullscreen raymarch of the auroral curtains into the reduced-res `aurora`
 * target. The forecast grid is one baked snapshot, reduced to the band table. The transmittance
 * table is a second copy of one the body Layer already holds (256x64 rgba16float, 128 KB): that
 * one lives inside its atmosphere renderer, out of another Layer's reach.
 */
export function createAuroraRenderer(
  device: GPUDevice,
  { targetFormat, oval, bandTable }: AuroraRendererOptions,
): AuroraRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'aurora',
      pipelines: {
        march: auroraMarchPipeline({ targetFormat }),
        transmittance: EARTH_TRANSMITTANCE_PIPELINE,
      },
      resources: {
        uniforms: uniformBuffer(AURORA_UNIFORMS.size),
        scattering: uniformBuffer(SCATTERING_PARAMS_LAYOUT.size, {
          initial: earthScatteringParams(),
        }),
        oval: textureSpec(
          {
            size: [OVAL_GRID_WIDTH, OVAL_GRID_HEIGHT],
            format: 'r8unorm',
            usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
          },
          { bytes: oval, bytesPerRow: OVAL_GRID_WIDTH },
        ),
        flipbook: textureSpec({
          size: [CURTAIN_FLIPBOOK.width, CURTAIN_FLIPBOOK.height, CURTAIN_FLIPBOOK.frames],
          dimension: '3d',
          format: 'r8unorm',
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
        }),
        // N x 1, not 1D: WebKit has no `textureSampleLevel` for `texture_1d` (RENDERER.md).
        profiles: textureSpec(
          {
            size: [DEPOSITION_PROFILE.values.length, 1],
            format: 'rg16float',
            usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
          },
          { bytes: heightProfileTexels(), bytesPerRow: DEPOSITION_PROFILE.values.length * 4 },
        ),
        transmittanceLut: textureSpec({
          size: [...TRANSMITTANCE_LUT_SIZE],
          format: 'rgba16float',
          usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
        }),
        jitterMask: textureSpec({
          size: [BLUE_NOISE_MASK_SIZE, BLUE_NOISE_MASK_SIZE * BLUE_NOISE_MASK_SLICES],
          format: 'r8unorm',
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
        }),
        bandTable: storageBuffer(bandTable.byteLength, { initial: bandTable }),
      },
    }),
  );
}
