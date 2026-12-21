import type { VolumeFieldRenderer } from '../@types/VolumeFieldRenderer';
import type { VolumeFieldRendererOptions } from '../@types/VolumeFieldRendererOptions';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { meshBuffers } from '../../../resources/meshBuffers';
import { keyed } from '../../../resources/keyed';
import { textureSpec } from '../../../resources/textureSpec';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import {
  BLUE_NOISE_MASK_SIZE,
  BLUE_NOISE_MASK_SLICES,
} from '../../../../../data/volume/blueNoiseMask';
import { VOLUME_CUBE_CORNERS } from '../data/volumeCubeCorners.constants';
import { VOLUME_CUBE_INDICES } from '../data/volumeCubeIndices.constants';
import { VOLUME_FADE_UNIFORMS } from '../data/volumeFadeUniforms.constants';
import { VOLUME_UNIFORMS } from '../data/volumeUniforms.constants';
import { VOLUME_REGION_UNIFORMS } from '../data/volumeRegionUniforms.constants';
import { volumeDecayPipeline } from './pipelines/volumeDecayPipeline';
import { volumePaletteTexture } from './textures/volumePaletteTexture';
import { volumeMarchPipeline } from './pipelines/volumeMarchPipeline';

/**
 * volumeFieldRenderer: multi-field, palette-driven, additive 3D scalar-field raymarch (spec:
 * 'docs/superpowers/specs/2026-05-09-scalar-volume-renderer-design.md'). One shared cube mesh;
 * each field's march uniforms are made the first time it draws; its volume texture is the
 * caller's (`VolumeFieldResident`). The march pipelines are
 * the REGION variants; the LEVELS debug twins are `volumeLevelsRenderer`'s.
 */
export function createVolumeFieldRenderer(
  device: GPUDevice,
  { targetFormat }: VolumeFieldRendererOptions,
): VolumeFieldRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'volumeField',
      specs: {
        march0: volumeMarchPipeline({ targetFormat, region: 0, levels: false }),
        march1: volumeMarchPipeline({ targetFormat, region: 1, levels: false }),
        march2: volumeMarchPipeline({ targetFormat, region: 2, levels: false }),
        decay: volumeDecayPipeline({ targetFormat }),
      },
      resources: {
        cube: meshBuffers('scalarVolume-cube', [VOLUME_CUBE_CORNERS], VOLUME_CUBE_INDICES),
        jitterMask: textureSpec('scalarVolume-jitter-mask', {
          size: [BLUE_NOISE_MASK_SIZE, BLUE_NOISE_MASK_SIZE * BLUE_NOISE_MASK_SLICES],
          format: 'r8unorm',
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
        }),
        placeholderTexture: textureSpec('density-region-placeholder', {
          size: { width: 1, height: 1, depthOrArrayLayers: 1 },
          format: 'r8unorm',
          dimension: '3d',
          usage: GPUTextureUsage.TEXTURE_BINDING,
        }),
        placeholderUniforms: uniformBuffer(
          'density-region-placeholder',
          VOLUME_REGION_UNIFORMS.size,
        ),
        fields: keyed('scalarVolume-field', (id) => ({
          uniforms: uniformBuffer(`scalarVolume-uniform-${id}`, VOLUME_UNIFORMS.size),
          fade: uniformBuffer(`scalarVolume-fade-uniform-${id}`, VOLUME_FADE_UNIFORMS.size),
        })),
        palettes: keyed('scalarVolume-palette', (id) => ({ lut: volumePaletteTexture(id) })),
        regions: keyed('density-region', (id) => ({
          uniforms: uniformBuffer(`density-region-uniform-${id}`, VOLUME_REGION_UNIFORMS.size),
        })),
      },
    }),
  );
}
