/** texturedBodyPipelines — the sphere-map rows, the bind-group layout derived from them, and the pipeline. */

import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import type { TextureKind } from '../../../../@types/data/TextureKind';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import vsCode from '../../../../services/gpu/shaders/bodies/texturedBody/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/bodies/texturedBody/fragment.wesl?static';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'texturedBody.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'texturedBody.fragment', code: fsCode };

/**
 * Per-kind sphere-map config: bind-group binding, GPU format and 1×1 placeholder
 * texel. Layout, placeholders and bind groups are all derived from these rows.
 * A body with no `horizon` map binds the placeholder, which reads fully lit.
 * `normal` is LINEAR `rgba8unorm`: its RG channels carry slope data, which an
 * sRGB decode would corrupt. Bindings 0 (uniform), 1 (sampler), 3 (ring) are fixed.
 */
export const KIND_CFG = {
  surface: { binding: 2, format: 'rgba8unorm-srgb', placeholder: [128, 128, 128, 255] },
  normal: { binding: 4, format: 'rgba8unorm', placeholder: [128, 128, 255, 255] }, // LINEAR — RG are slope data, never -srgb; [128,128,255] decodes to (0,0,1) = flat
  horizon: { binding: 5, format: 'rgba8unorm', placeholder: [0, 0, 0, 0] }, // angle bytes; byte 0 = −3°, fully lit, whole sky open
} as const satisfies Partial<
  Record<
    TextureKind,
    {
      binding: number;
      format: GPUTextureFormat;
      placeholder: readonly [number, number, number, number];
    }
  >
>;

export const SPHERE_MAP_KINDS = Object.keys(KIND_CFG) as (keyof typeof KIND_CFG)[];

export const TEXTURED_BODY_LAYOUT = bindGroupLayoutSpec('texturedBody-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  ...SPHERE_MAP_KINDS.map((kind) => ({
    binding: KIND_CFG[kind].binding,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float' as const },
  })),
  { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
]);

/** @param horizonConstants `horizonLookupConstants`, passed to the fragment stage as is. */
export function texturedBodyPipelineSpec(
  targetFormat: GPUTextureFormat,
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
  horizonConstants: Record<string, GPUPipelineConstantValue>,
): RenderPipelineSpec {
  return {
    label: 'texturedBody-pipeline',
    layout: [TEXTURED_BODY_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: 12, // 3 × f32 position
          attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
        },
        {
          arrayStride: 8, // 2 × f32 uv
          attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x2' }],
        },
      ],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      constants: horizonConstants,
      targets: [{ format: targetFormat }],
    },
    primitive: {
      topology: 'triangle-list',
      frontFace: 'ccw', // outward-facing (matches uvSphereMesh winding)
      // Keep the FAR hemisphere: front faces vanish once the camera crosses inside
      // the 5% shell (a legal close approach), taking the body with them.
      cullMode: 'front',
    },
    depthStencil: {
      format: depthFormat,
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
}
