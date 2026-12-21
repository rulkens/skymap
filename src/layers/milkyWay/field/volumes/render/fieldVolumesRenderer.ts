/**
 * fieldVolumesRenderer: the three noise bakes the field samples (dust ridges, domain warp, star
 * grain), ~17 MB of 3D textures. The textures are keyed so boot allocates none: the bake job
 * materialises them on the field's first show, and the bake pipelines sit in their own renderer
 * so they never gate the splat draws.
 */
import type { FieldVolumesRenderer } from '../@types/FieldVolumesRenderer';
import { createRenderer } from '../../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../../services/gpu/rendererDef';
import { keyed } from '../../../../../services/gpu/resources/keyed';
import type { FieldVolumeName } from '../@types/FieldVolumeName';
import { FIELD_VOLUME_SAMPLER } from './samplers/fieldVolumeSampler';
import { fieldVolumeTextureSpec } from './textures/fieldVolumeTextureSpec';
import { bakeVolumePipeline } from './pipelines/bakeVolumePipeline';

export function createFieldVolumesRenderer(device: GPUDevice): FieldVolumesRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'fieldVolumes',
      pipelines: {
        dustNoiseBake: bakeVolumePipeline({ volume: 'dustNoise' }),
        warpNoiseBake: bakeVolumePipeline({ volume: 'warpNoise' }),
        starGrainBake: bakeVolumePipeline({ volume: 'starGrain' }),
      },
      resources: {
        volumes: keyed('galaxy:fieldVolumes', (name) => ({
          texture: fieldVolumeTextureSpec(name as FieldVolumeName),
        })),
        volumeSampler: FIELD_VOLUME_SAMPLER,
      },
    }),
  );
}
