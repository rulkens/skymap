import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { BakeVolumePipelineOptions } from '../../@types/BakeVolumePipelineOptions';
import { FIELD_VOLUME_BAKES } from '../../data/fieldVolumeBakes.constants';
import { BAKE_VOLUME_LAYOUT } from '../layouts/bakeVolumeLayout';

export function bakeVolumePipeline({ volume }: BakeVolumePipelineOptions): ComputePipelineSpec {
  return {
    label: `galaxy:${volume}BakePipe`,
    layout: [BAKE_VOLUME_LAYOUT],
    compute: { module: FIELD_VOLUME_BAKES[volume].shader, entryPoint: 'cs' },
  };
}
