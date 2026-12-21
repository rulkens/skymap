import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { SceneTargetOptions } from '../../../@types/SceneTargetOptions';
import { SCENE_CAMERA_LAYOUT } from '../layouts/sceneCameraLayout';
import { SPLAT_ASSET_DEG0_LAYOUT } from '../layouts/splatAssetDeg0Layout';
import { SPLAT_ASSET_DEG1_LAYOUT } from '../layouts/splatAssetDeg1Layout';
import { SPLAT_ORDER_VERTEX_LAYOUT } from '../layouts/splatOrderVertexLayout';
import fsCode from '../shaders/splat/fragment.wesl?static';
import vsCode from '../shaders/splat/vertex.wesl?static';

// Straight (unpremultiplied) alpha: the fragment emits colour and alpha separately, so this is
// NOT `PREMULTIPLIED_OVER_BLEND`.
const STRAIGHT_ALPHA_BLEND: GPUBlendState = {
  color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
  alpha: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
};

export function splatPipeline(shDegree: 0 | 1, opts: SceneTargetOptions): RenderPipelineSpec {
  return {
    label: `scene-splat-deg${shDegree}`,
    layout: [
      SCENE_CAMERA_LAYOUT,
      shDegree === 0 ? SPLAT_ASSET_DEG0_LAYOUT : SPLAT_ASSET_DEG1_LAYOUT,
    ],
    vertex: {
      module: vsCode,
      entryPoint: `vs_deg${shDegree}`,
      buffers: [SPLAT_ORDER_VERTEX_LAYOUT],
    },
    fragment: {
      module: fsCode,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: STRAIGHT_ALPHA_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'less' },
  };
}
