import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import VS from '../../../../../services/gpu/shaders/milkyWay/field/hiiSplat/vertex.wesl?static';
import FS from '../../../../../services/gpu/shaders/milkyWay/field/hiiSplat/erosionFragment.wesl?static';
import { HII_EROSION_LAYOUT } from '../layouts/hiiErosionLayout';

/** Serves both the shells and the dig tiers. */
export function hiiErosionPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:hiiErosionPipe',
    layout: [HII_EROSION_LAYOUT],
    vertex: { module: VS, entryPoint: 'vs' },
    fragment: {
      module: FS,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
