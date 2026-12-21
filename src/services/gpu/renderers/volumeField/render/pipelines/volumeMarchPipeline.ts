/**
 * volumeMarchPipeline: one field's raymarch. Every variant shares one layout (field group 0, the
 * shared fade layout at 1, region at 2), so any field's bind groups fit any variant. `region`
 * is the REGION constant: 0 compiles the region code out (the spike measured an empty region
 * branch at +0.1 ms), 1 the steady march, 2 the fading one.
 */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { VolumeMarchPipelineOptions } from '../../@types/VolumeMarchPipelineOptions';
import VERTEX from '../../../../shaders/scalarVolume/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/scalarVolume/fragment.wesl?static';
import { FADE_UNIFORMS_LAYOUT } from '../../../../bindGroupLayouts/fadeUniforms';
import { WEIGHTED_ADDITIVE_BLEND } from '../../data/weightedAdditiveBlend.constants';
import { VOLUME_CORNER_LAYOUT } from '../layouts/volumeCornerLayout';
import { VOLUME_FIELD_LAYOUT } from '../layouts/volumeFieldLayout';
import { VOLUME_REGION_LAYOUT } from '../layouts/volumeRegionLayout';

export function volumeMarchPipeline(opts: VolumeMarchPipelineOptions): RenderPipelineSpec {
  return {
    label: `scalarVolume-pipeline-region${opts.region}${opts.levels ? '-levels' : ''}`,
    layout: [VOLUME_FIELD_LAYOUT, FADE_UNIFORMS_LAYOUT, VOLUME_REGION_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs_main', buffers: VOLUME_CORNER_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs_main',
      constants: { REGION: opts.region, LEVELS: Number(opts.levels) },
      targets: [{ format: opts.targetFormat, blend: WEIGHTED_ADDITIVE_BLEND }],
    },
    primitive: {
      topology: 'triangle-list',
      cullMode: 'front', // ← back faces only; see fragment.wesl module header
    },
  };
}
