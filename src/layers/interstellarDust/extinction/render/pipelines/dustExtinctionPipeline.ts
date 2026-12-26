import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { DustExtinctionPipelineOptions } from '../../@types/DustExtinctionPipelineOptions';
import VERTEX from '../../../../../services/gpu/shaders/dustExtinction/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/dustExtinction/fragment.wesl?static';
import { DUST_EXTINCTION_REGION_LAYOUT } from '../layouts/dustExtinctionRegionLayout';
import { DUST_EXTINCTION_UNIFORMS_LAYOUT } from '../layouts/dustExtinctionUniformsLayout';
import { DUST_EXTINCTION_VOLUME_LAYOUT } from '../layouts/dustExtinctionVolumeLayout';

/** One REGION variant of the march into the `rgba32uint` extinction row; integer targets take no blend. */
export function dustExtinctionPipeline(opts: DustExtinctionPipelineOptions): RenderPipelineSpec {
  return {
    label: `dust-extinction-pipeline-region${opts.region}`,
    layout: [
      DUST_EXTINCTION_UNIFORMS_LAYOUT,
      DUST_EXTINCTION_VOLUME_LAYOUT,
      DUST_EXTINCTION_REGION_LAYOUT,
    ],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      constants: { REGION: opts.region },
      targets: [{ format: 'rgba32uint' }],
    },
  };
}
