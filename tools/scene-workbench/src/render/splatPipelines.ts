/**
 * splatPipelines — the deg-0 and deg-1 splat pipelines as data. The deg-0 layout
 * omits `sh1`: WebGPU validates a layout only against what the entry point
 * statically uses, and `vs_deg0` never touches it.
 */
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { SCENE_CAMERA_LAYOUT } from './sceneCameraUniform';
import fsCode from './shaders/splat/fragment.wesl?static';
import vsCode from './shaders/splat/vertex.wesl?static';

// Straight (unpremultiplied) alpha: the fragment emits colour and alpha
// separately, so this is NOT `PREMULTIPLIED_OVER_BLEND`.
const STRAIGHT_ALPHA_BLEND: GPUBlendState = {
  color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
  alpha: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
};

export const SPLAT_ASSET_LAYOUTS = {
  0: bindGroupLayoutSpec('scene-splat-asset-deg0', [
    bufferEntry(0, GPUShaderStage.VERTEX, 'read-only-storage'),
  ]),
  1: bindGroupLayoutSpec('scene-splat-asset-deg1', [
    bufferEntry(0, GPUShaderStage.VERTEX, 'read-only-storage'),
    bufferEntry(1, GPUShaderStage.VERTEX, 'read-only-storage'),
  ]),
} as const;

export function splatPipeline(shDegree: 0 | 1, targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: `scene-splat-deg${shDegree}`,
    layout: [SCENE_CAMERA_LAYOUT, SPLAT_ASSET_LAYOUTS[shDegree]],
    vertex: {
      module: vsCode,
      entryPoint: `vs_deg${shDegree}`,
      buffers: [
        {
          arrayStride: 4,
          stepMode: 'instance',
          attributes: [{ shaderLocation: 0, offset: 0, format: 'uint32' }],
        },
      ],
    },
    fragment: {
      module: fsCode,
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend: STRAIGHT_ALPHA_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'less' },
  };
}
