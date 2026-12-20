/** galaxyPickPipelines — the galaxy point-sprite pick pipeline as data. */

import vsCode from '../../../../services/gpu/shaders/galaxyCatalog/points/vertex.wesl?static';
import pickFsCode from '../../../../services/gpu/shaders/galaxyCatalog/points/pickFragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import { FADE_UNIFORMS_LAYOUT } from '../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { SOURCE_UNIFORMS_LAYOUT } from '../../../../services/gpu/bindGroupLayouts/sourceUniforms';
import { FOCUS_UNIFORMS_LAYOUT } from '../../../../services/gpu/bindGroupLayouts/focusUniforms';
import { POINT_STRIDE, GALAXY_POINT_VERTEX_ATTRIBUTES } from './galaxyPointVertexLayout';

// Own modules, not the point pipeline's: the shared vertex source compiles once per pipeline.
const VERTEX: ShaderSource = { label: 'pick.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'pick.pickFragment', code: pickFsCode };

/** `@group(0)`: the pick frame's own uniforms. */
export const GALAXY_PICK_LAYOUT = bindGroupLayoutSpec('pick-bgl-group0', [
  {
    binding: 0,
    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform' },
  },
]);

/**
 * `reversedZ` selects the COSMO slab's depth convention (single-sourced in `SLAB_REVERSED_Z`).
 * Groups 1-3 are the point pipeline's specs, so its bind groups work in either pipeline.
 */
export function galaxyPickPipeline(reversedZ: boolean): RenderPipelineSpec {
  return {
    label: 'pick-pipeline',
    layout: [
      GALAXY_PICK_LAYOUT,
      FADE_UNIFORMS_LAYOUT,
      SOURCE_UNIFORMS_LAYOUT,
      FOCUS_UNIFORMS_LAYOUT,
    ],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      // The layout is GalaxyPointRenderer's, the single source of truth for both pipelines.
      buffers: [
        {
          arrayStride: POINT_STRIDE,
          stepMode: 'instance',
          attributes: [...GALAXY_POINT_VERTEX_ATTRIBUTES],
        },
      ],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fsPick',
      // r32uint: 32-bit unsigned int per texel.  No blend descriptor;
      // WebGPU disallows blending on integer formats.  Depth test
      // resolves overlapping fragments instead.
      targets: [{ format: 'r32uint' }],
    },
    primitive: { topology: 'triangle-list' },
    // Front-most point wins per pixel (the visual pass omits depth so
    // additive halos can overlap; the pick pass needs single-claim).
    // `depthWriteEnabled` must be true or every fragment passes.
    depthStencil: {
      format: 'depth24plus',
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
}
