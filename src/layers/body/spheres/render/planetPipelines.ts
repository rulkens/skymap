/** planetPipelines — the planet's per-instance record contract and its one pipeline (no bind groups). */

import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import vsCode from '../../../../services/gpu/shaders/bodies/planet/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/bodies/planet/fragment.wesl?static';

const VERTEX: ShaderSource = { label: 'planet.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'planet.fragment', code: fsCode };

/**
 * Float32 slots in the instance record: four `vec4` MVP columns, then `vec4`s of
 * albedo, sunDirLocal and camPosLocal (xyz + 1 pad each) = 28. `camPosLocal` is the
 * analytic sphere test's ray ORIGIN; the pipeline has no bind group, so it rides the
 * record.
 */
export const INSTANCE_FLOATS = 28;

/** Per-instance byte stride; a mismatch with the descriptor validate-errors or silently reads garbage. */
export const INSTANCE_STRIDE = INSTANCE_FLOATS * 4; // 112 bytes

/**
 * Per-instance attributes at `@location`s 1..7 (0 is the vertex position). Byte
 * offsets must match `planet/vertex.wesl` exactly. `camPosLocal` takes a whole
 * `vec4` slot: packing it into the free `.w` lanes would split it across two
 * attributes to save 16 bytes per body.
 */
const INSTANCE_ATTRIBUTES: readonly GPUVertexAttribute[] = [
  { shaderLocation: 1, offset: 0, format: 'float32x4' }, // mvp column 0
  { shaderLocation: 2, offset: 16, format: 'float32x4' }, // mvp column 1
  { shaderLocation: 3, offset: 32, format: 'float32x4' }, // mvp column 2
  { shaderLocation: 4, offset: 48, format: 'float32x4' }, // mvp column 3
  { shaderLocation: 5, offset: 64, format: 'float32x4' }, // albedo (rgb + pad)
  { shaderLocation: 6, offset: 80, format: 'float32x4' }, // sunDirLocal (xyz + pad)
  { shaderLocation: 7, offset: 96, format: 'float32x4' }, // camPosLocal (xyz + pad)
];

/** An explicit empty layout keeps this off the 'auto'-layout path. */
export function planetPipelineSpec(
  targetFormat: GPUTextureFormat,
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
): RenderPipelineSpec {
  return {
    label: 'planet-pipeline',
    layout: [],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: 12, // 3 × f32 position (per-vertex)
          attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
        },
        {
          arrayStride: INSTANCE_STRIDE,
          stepMode: 'instance',
          // Spread: `@webgpu/types` declares the field mutable, the export is readonly.
          attributes: [...INSTANCE_ATTRIBUTES],
        },
      ],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [
        {
          format: targetFormat,
        },
      ],
    },
    primitive: {
      topology: 'triangle-list',
      frontFace: 'ccw', // matches uvSphereMesh winding
      // Keep the proxy's FAR hemisphere: front faces would vanish once the camera
      // crossed inside the 5% shell (a legal close approach) and take the body
      // with them; the far hemisphere still covers the disc from in there.
      cullMode: 'front',
    },
    depthStencil: {
      format: depthFormat,
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
}
