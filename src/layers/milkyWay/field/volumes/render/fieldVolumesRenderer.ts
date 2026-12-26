import type { FieldVolumesRenderer } from '../@types/FieldVolumesRenderer';
import { createRenderer } from '../../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../../services/gpu/rendererDef';
import { keyed } from '../../../../../services/gpu/resources/keyed';
import type { FieldVolumeName } from '../@types/FieldVolumeName';
import { fieldVolumeTextureSpec } from './textures/fieldVolumeTextureSpec';
import { bakeVolumePipeline } from './pipelines/bakeVolumePipeline';
import { starGrainDownsamplePipeline } from './pipelines/starGrainDownsamplePipeline';
import { starGrainPackPipeline } from './pipelines/starGrainPackPipeline';
import { starGrainPointsPipeline } from './pipelines/starGrainPointsPipeline';
import { STAR_GRAIN_LEVELS_TEXTURE } from './textures/starGrainLevelsTexture';
import { STAR_GRAIN_TEXTURE } from './textures/starGrainTexture';
import { STAR_GRAIN_BAKE_UNIFORMS } from './uniforms/starGrainBakeUniforms';
import { storageBuffer } from '../../../../../services/gpu/resources/storageBuffer';
import { uniformBuffer } from '../../../../../services/gpu/resources/uniformBuffer';
import { STAR_GRAIN_LEVEL_OFFSETS, STAR_GRAIN_MIP_LEVELS } from '../data/starGrainVolume.constants';

/**
 * fieldVolumesRenderer: the volumes the field samples (dust ridges, domain warp, star grain), 3D
 * textures that are keyed so boot allocates none: the noise and star-grain bake jobs
 * materialise them on the field's first show, and the bake pipelines sit in their own renderer so
 * they never gate the splat draws.
 */
export function createFieldVolumesRenderer(device: GPUDevice): FieldVolumesRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'fieldVolumes',
      pipelines: {
        dustNoiseBake: bakeVolumePipeline({ volume: 'dustNoise' }),
        warpNoiseBake: bakeVolumePipeline({ volume: 'warpNoise' }),
        starGrainPoints: starGrainPointsPipeline,
        starGrainDownsample: starGrainDownsamplePipeline,
        starGrainPack: starGrainPackPipeline,
      },
      resources: {
        volumes: keyed((name) => ({
          texture: fieldVolumeTextureSpec(name as FieldVolumeName),
        })),
        starGrain: keyed(() => ({ texture: STAR_GRAIN_TEXTURE })),
        starGrainScratch: keyed(() => ({
          levels: STAR_GRAIN_LEVELS_TEXTURE,
          packed: storageBuffer(STAR_GRAIN_LEVEL_OFFSETS[STAR_GRAIN_MIP_LEVELS]!, {
            copySource: true,
          }),
          params: uniformBuffer(STAR_GRAIN_BAKE_UNIFORMS.size),
        })),
      },
    }),
  );
}
