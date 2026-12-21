/**
 * bodyPickPointPipeline: the scene-star point pick (`vs` clamps true depth onto the scene-star
 * band). Pick billboards are 18 px, a generous target for sparse click-invited bodies.
 */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { BodyPickPipelineOptions } from '../../@types/BodyPickPipelineOptions';
import STAR_POINT_PICK from '../../../../shaders/bodies/starPointPick.wesl?static';
import { resolveDepthCompare } from '../../../../../../utils/gpu/resolveDepthCompare';
import { BODY_PICK_POINT_STRIDE } from '../../data/bodyPickPointStride.constants';
import { BODY_PICK_POINT_LAYOUT } from '../layouts/bodyPickPointLayout';

export function bodyPickPointPipeline(opts: BodyPickPipelineOptions): RenderPipelineSpec {
  return {
    label: 'body-pick-point-pipeline',
    layout: [BODY_PICK_POINT_LAYOUT],
    vertex: {
      module: STAR_POINT_PICK,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: BODY_PICK_POINT_STRIDE,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x3' }, // posRelCamMpc
            { shaderLocation: 1, offset: 12, format: 'uint32' }, // packedId
          ],
        },
      ],
    },
    fragment: { module: STAR_POINT_PICK, entryPoint: 'fsPick', targets: [{ format: 'r32uint' }] },
    primitive: { topology: 'triangle-list' },
    depthStencil: {
      format: 'depth32float',
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
