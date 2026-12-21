/** earthPipelines — the map-kind rows, the bind-group layout derived from them, and the two cull variants. */

import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import type { TextureKind } from '../../../../@types/data/TextureKind';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import vsCode from '../../../../services/gpu/shaders/bodies/earth/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/bodies/earth/fragment.wesl?static';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'earth.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'earth.fragment', code: fsCode };

/**
 * Per-kind binding and 1x1 placeholder texel (one byte per channel of the kind's
 * format); the layout, placeholders and bind group all iterate it. Format is not a
 * row: `bodyTextureFormat` picks it, so a placeholder cannot contradict the real
 * map. Total over `TextureKind`.
 */
export const KIND_CFG = {
  // Mid-blue, opaque.
  surface: { binding: 2, placeholder: [70, 110, 160, 255] },
  // roughness=1 (R), ocean mask=0 (G): matte, glint-free.
  material: { binding: 3, placeholder: [255, 0, 0, 255] },
  // Black: no emissive term.
  night: { binding: 4, placeholder: [0, 0, 0, 255] },
  // Flat tangent-space normal: RG=128 gives nxy=(0,0), nz=1.
  normal: { binding: 5, placeholder: [128, 128, 255, 255] },
  // No cloud: coverage 0 keeps the fragment's cloud shadow and night occlusion inert.
  clouds: { binding: 6, placeholder: [0] },
  // Byte 0 in every sector: the horizon at −3°, fully lit, the whole sky open.
  horizon: { binding: 7, placeholder: [0, 0, 0, 0] },
} as const satisfies Record<TextureKind, { binding: number; placeholder: readonly number[] }>;

/** Every `TextureKind`, in `KIND_CFG` order. */
export const MAP_KINDS = Object.keys(KIND_CFG) as TextureKind[];

export const EARTH_LAYOUT = bindGroupLayoutSpec('earth-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  {
    binding: 1,
    visibility: GPUShaderStage.FRAGMENT,
    sampler: { type: 'filtering' },
  },
  ...MAP_KINDS.map((kind) => ({
    binding: KIND_CFG[kind].binding,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float' as const },
  })),
]);

/** @param horizonConstants `horizonLookupConstants`, passed to the fragment stage as is. */
export function earthPipelineSpec(
  cullMode: GPUCullMode,
  targetFormat: GPUTextureFormat,
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
  horizonConstants: Record<string, GPUPipelineConstantValue>,
): RenderPipelineSpec {
  return {
    label: `earth-pipeline-cull-${cullMode}`,
    layout: [EARTH_LAYOUT],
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
        {
          arrayStride: 12, // 3 × f32 tangent (unit +u=east)
          attributes: [{ shaderLocation: 2, offset: 0, format: 'float32x3' }],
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
      frontFace: 'ccw', // CCW = outward-facing (matches cubeSphereMesh winding)
      cullMode, // 'back' discards inward-facing (inner-surface) triangles
    },
    depthStencil: {
      format: depthFormat,
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
}
