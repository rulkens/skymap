import vsCode from '../../shaders/debugLines/vertex.wesl?static';
import fsCode from '../../shaders/debugLines/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { PREMULTIPLIED_OVER_BLEND } from '../../lib/blendStates';
import { DEBUG_LINE_INSTANCE_LAYOUT } from '../../lib/debugLineInstanceLayout';
import { UNIT_QUAD_VERTEX_LAYOUT } from '../../lib/unitQuad';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'debugLines.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'debugLines.fragment', code: fsCode };

export const DEBUG_LINE_LAYOUT = bindGroupLayoutSpec('debug-line-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);

export function debugLinePipeline(format: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'debug-line-pipeline',
    layout: [DEBUG_LINE_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [UNIT_QUAD_VERTEX_LAYOUT, DEBUG_LINE_INSTANCE_LAYOUT],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [
        {
          format,
          // Premultiplied-alpha OVER — debug lines occlude, not accumulate.
          blend: PREMULTIPLIED_OVER_BLEND,
        },
      ],
    },
    primitive: { topology: 'triangle-strip' },
    // No depthStencil — always-visible overlay (the approved design: the
    // route + gizmo must read even when occluded by sky content).
  };
}
