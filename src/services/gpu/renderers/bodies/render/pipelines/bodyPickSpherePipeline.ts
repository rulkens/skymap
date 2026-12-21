/**
 * bodyPickSpherePipeline: the unit-sphere mesh is only PROXY geometry; `spherePick.wesl` inflates
 * it, ray-traces the analytic sphere per fragment and writes that hit's depth, so the clickable disc
 * is the body's exact disc. Depth-tested (NEAR0 profile) so a Moon in front of Earth wins.
 */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { BodyPickPipelineOptions } from '../../@types/BodyPickPipelineOptions';
import SPHERE_PICK from '../../../../shaders/bodies/spherePick.wesl?static';
import { resolveDepthCompare } from '../../../../../../utils/gpu/resolveDepthCompare';
import { BODY_PICK_SPHERE_LAYOUT } from '../layouts/bodyPickSphereLayout';

export function bodyPickSpherePipeline(opts: BodyPickPipelineOptions): RenderPipelineSpec {
  return {
    label: 'body-pick-sphere-pipeline',
    layout: [BODY_PICK_SPHERE_LAYOUT],
    vertex: {
      module: SPHERE_PICK,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: 12, // 3 x f32 position (per-vertex)
          attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
        },
      ],
    },
    // r32uint cannot blend; depth resolves overlapping spheres instead.
    fragment: { module: SPHERE_PICK, entryPoint: 'fsPick', targets: [{ format: 'r32uint' }] },
    primitive: {
      topology: 'triangle-list',
      frontFace: 'ccw', // matches uvSphereMesh winding + the visual sphere bodies
      // `front`, not `back`: the mesh is a 5%-inflated proxy the shader ray-traces through, so the
      // FAR hemisphere must rasterise. Culling back faces would drop the pick the moment the
      // camera crossed inside the shell, a legal close approach.
      cullMode: 'front',
    },
    depthStencil: {
      format: 'depth32float',
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
