import vsCode from '../../shaders/labels3d/vertex.wesl?static';
import fsCode from '../../shaders/labels3d/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../lib/blendStates';
import { UNIT_QUAD_VERTEX_LAYOUT } from '../../lib/unitQuad';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** Per-glyph instance-buffer stride — see the renderer header's byte table. */
export const LABEL3D_GLYPH_INSTANCE_BYTES = 44;

const VERTEX: ShaderSource = { label: 'labels3d.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'labels3d.fragment', code: fsCode };

// 0: uniform (CameraUniforms, vertex); 1: read-only storage (Label3DData[],
// vertex); 2/3: atlas texture_2d_array + sampler (fragment) — same
// bindings labelRenderer's BGL uses, which is what lets fragment.wesl
// `import package::lib::msdf::shadeMsdf` instead of copying median3.
export const LABEL3D_LAYOUT = bindGroupLayoutSpec('label3d-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
  bufferEntry(1, GPUShaderStage.VERTEX, 'read-only-storage'),
  {
    binding: 2,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '2d-array' },
  },
  { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);

export function label3DPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'label3d-pipeline',
    layout: [LABEL3D_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [
        UNIT_QUAD_VERTEX_LAYOUT,
        {
          arrayStride: LABEL3D_GLYPH_INSTANCE_BYTES,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 1, offset: 0, format: 'float32x2' }, // localOffset
            { shaderLocation: 2, offset: 8, format: 'float32x2' }, // localSize
            { shaderLocation: 3, offset: 16, format: 'float32x4' }, // uvRect
            { shaderLocation: 4, offset: 32, format: 'uint32' }, // labelIndex
            { shaderLocation: 5, offset: 36, format: 'uint32' }, // repeatIndex
            { shaderLocation: 6, offset: 40, format: 'uint32' }, // fontIndex
          ],
        },
      ],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      // Additive, not premultiplied OVER — see fragment.wesl's header for
      // the Apple-Silicon HDR-target coherency landmine this avoids.
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-strip' },
    // No depthStencil — world-geometry text, drawn depthless like the ZoA
    // band it generalizes.
  };
}
