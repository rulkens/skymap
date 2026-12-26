import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import VS from '../../../../../services/gpu/shaders/milkyWay/field/fieldSplat/vertex.wesl?static';
import FS from '../../../../../services/gpu/shaders/milkyWay/field/fieldSplat/fragment.wesl?static';
import { FIELD_SPLAT_LAYOUT } from '../layouts/fieldSplatLayout';

export function fieldSplatPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:fieldSplatPipe',
    layout: [FIELD_SPLAT_LAYOUT],
    vertex: { module: VS, entryPoint: 'vs' },
    fragment: {
      module: FS,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
