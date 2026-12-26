import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import VS from '../../../../../services/gpu/shaders/milkyWay/field/dustMap/vertex.wesl?static';
import FS from '../../../../../services/gpu/shaders/milkyWay/field/dustMap/fragment.wesl?static';
import { DUST_MAP_LAYOUT } from '../layouts/dustMapLayout';

/** One instanced quad per primary dust component, accumulating four depth-sliced optical depths. */
export function dustMapPipeline(dustMapFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:dustMapPipe',
    layout: [DUST_MAP_LAYOUT],
    vertex: { module: VS, entryPoint: 'vs' },
    fragment: {
      module: FS,
      entryPoint: 'fs',
      targets: [{ format: dustMapFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
