/** labelPickPipeline: label rectangles into the r32uint pick target; the depth band resolves overlaps (integer formats cannot blend). */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { LabelPickPipelineOptions } from '../../@types/LabelPickPipelineOptions';
import PICK from '../../../../shaders/labels/pick.wesl?static';
import { resolveDepthCompare } from '../../../../../../utils/gpu/resolveDepthCompare';
import { LABEL_PICK_INSTANCE_STRIDE } from '../../data/labelPickInstanceStride.constants';
import { LABEL_PICK_LAYOUT } from '../layouts/labelPickLayout';

export function labelPickPipeline(opts: LabelPickPipelineOptions): RenderPipelineSpec {
  return {
    label: 'label-pick-pipeline',
    layout: [LABEL_PICK_LAYOUT],
    vertex: {
      module: PICK,
      entryPoint: opts.reversedZ ? 'vsReversed' : 'vs',
      buffers: [
        {
          arrayStride: LABEL_PICK_INSTANCE_STRIDE,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x4' }, // rectPx
            { shaderLocation: 1, offset: 16, format: 'uint32' }, // packedId
          ],
        },
      ],
    },
    fragment: { module: PICK, entryPoint: 'fsPick', targets: [{ format: 'r32uint' }] },
    primitive: { topology: 'triangle-list' },
    depthStencil: {
      format: opts.depthFormat,
      // Writing depth makes a label's priority independent of its layer's registry position: a
      // geometry row recorded AFTER this one still loses the pixel to the band already stamped.
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
