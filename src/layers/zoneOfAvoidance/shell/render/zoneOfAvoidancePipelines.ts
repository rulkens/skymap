/**
 * zoneOfAvoidancePipelines — the band's visual and pick pipelines as data.
 * Both draw through the one vertex module and one uniforms layout.
 */

import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import VERTEX from '../../../../services/gpu/shaders/zoneOfAvoidance/vertex.wesl?static';
import FRAGMENT from '../../../../services/gpu/shaders/zoneOfAvoidance/fragment.wesl?static';
import FRAGMENT_PICK from '../../../../services/gpu/shaders/zoneOfAvoidance/fragmentPick.wesl?static';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { specFamily } from '../../../../../packages/shared/src/services/gpu/pipelines/specFamily';

export const ZONE_OF_AVOIDANCE_UNIFORMS_LAYOUT = bindGroupLayoutSpec(
  'zoneOfAvoidance-bgl-uniforms',
  [bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform')],
);

export const zoneOfAvoidancePipeline = specFamily(function zoneOfAvoidancePipeline(
  targetFormat: GPUTextureFormat,
): RenderPipelineSpec {
  return {
    label: 'zoneOfAvoidance-pipeline',
    layout: [ZONE_OF_AVOIDANCE_UNIFORMS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      // Pure additive: the band is emissive dust glow.
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
    // No depth test: the band draws into the depthless HDR target.
  };
});

export const ZONE_OF_AVOIDANCE_PICK_PIPELINE: RenderPipelineSpec = {
  label: 'zoneOfAvoidance-pick-pipeline',
  layout: [ZONE_OF_AVOIDANCE_UNIFORMS_LAYOUT],
  vertex: { module: VERTEX, entryPoint: 'vs' },
  fragment: {
    module: FRAGMENT_PICK,
    entryPoint: 'fsPick',
    // Integer target: no blend key (r32uint doesn't support blending).
    targets: [{ format: 'r32uint' }],
  },
  primitive: { topology: 'triangle-list' },
  depthStencil: {
    format: 'depth24plus',
    depthWriteEnabled: true,
    // COSMO's convention (slabs.ts) is non-reversed depth.
    depthCompare: resolveDepthCompare('nearer', false),
  },
};
