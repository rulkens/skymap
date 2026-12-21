/**
 * meshShadowPipeline: depth only, from the position stream alone. Unculled for the main
 * pipeline's reason (single sheets); the bias is the caster's half of the acne guard, the
 * fragment's normal offset the receiver's.
 */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import VERTEX from '../../../../shaders/bodies/meshShadow/vertex.wesl?static';
import {
  MESH_SHADOW_DEPTH_BIAS,
  MESH_SHADOW_DEPTH_BIAS_SLOPE,
} from '../../../../../../data/mesh/meshShadowMap';
import { MESH_SHADOW_DEPTH_FORMAT } from '../../data/meshShadowDepthFormat.constants';
import { MESH_SHADOW_LAYOUT } from '../layouts/meshShadowLayout';
import { MESH_SHADOW_VERTEX_LAYOUT } from '../layouts/meshShadowVertexLayout';

export const meshShadowPipeline: RenderPipelineSpec = {
  label: 'meshBody-shadow-pipeline',
  layout: [MESH_SHADOW_LAYOUT],
  vertex: { module: VERTEX, entryPoint: 'vs', buffers: MESH_SHADOW_VERTEX_LAYOUT },
  primitive: { topology: 'triangle-list', cullMode: 'none' },
  depthStencil: {
    format: MESH_SHADOW_DEPTH_FORMAT,
    depthWriteEnabled: true,
    depthCompare: 'less',
    depthBias: MESH_SHADOW_DEPTH_BIAS,
    depthBiasSlopeScale: MESH_SHADOW_DEPTH_BIAS_SLOPE,
  },
};
