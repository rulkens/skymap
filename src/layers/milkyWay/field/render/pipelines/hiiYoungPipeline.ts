import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import VS from '../../../../../services/gpu/shaders/milkyWay/field/hiiSplat/vertex.wesl?static';
import FS from '../../../../../services/gpu/shaders/milkyWay/field/hiiSplat/youngFragment.wesl?static';
import { HII_YOUNG_LAYOUT } from '../layouts/hiiYoungLayout';

export function hiiYoungPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:hiiYoungPipe',
    layout: [HII_YOUNG_LAYOUT],
    vertex: { module: VS, entryPoint: 'vs' },
    fragment: {
      module: FS,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
