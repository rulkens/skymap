import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { VolumeDecayPipelineOptions } from '../../@types/VolumeDecayPipelineOptions';
import DECAY_VERTEX from '../../../../shaders/scalarVolume/vertexDecay.wesl?static';
import DECAY_FRAGMENT from '../../../../shaders/scalarVolume/decayFragment.wesl?static';
import { VOLUME_DECAY_BLEND } from '../../data/volumeDecayBlend.constants';

/** One triangle that scales the target by (1 - blend constant); drawn once per frame, below weight 1. */
export function volumeDecayPipeline(opts: VolumeDecayPipelineOptions): RenderPipelineSpec {
  return {
    label: 'scalarVolume-decay-pipeline',
    layout: [],
    vertex: { module: DECAY_VERTEX, entryPoint: 'vs' },
    fragment: {
      module: DECAY_FRAGMENT,
      entryPoint: 'fs',
      targets: [
        {
          format: opts.targetFormat,
          blend: { color: VOLUME_DECAY_BLEND, alpha: VOLUME_DECAY_BLEND },
        },
      ],
    },
  };
}
