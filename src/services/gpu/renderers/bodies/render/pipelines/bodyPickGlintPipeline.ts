/**
 * bodyPickGlintPipeline: the sub-pixel body glint pick. `vsGlint` FORCES a per-instance class band
 * so planets and moons rank by importance (earth > planet > moon), not nearness. It reads a third
 * `bandClass` attribute, widening the stride 16 to 20; everything else matches the scene-star pipeline.
 */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { BodyPickPipelineOptions } from '../../@types/BodyPickPipelineOptions';
import { bodyPickPointPipeline } from './bodyPickPointPipeline';
import { BODY_PICK_GLINT_STRIDE } from '../../data/bodyPickGlintStride.constants';

export function bodyPickGlintPipeline(opts: BodyPickPipelineOptions): RenderPipelineSpec {
  const points = bodyPickPointPipeline(opts);
  return {
    ...points,
    label: 'body-pick-point-glint-pipeline',
    vertex: {
      ...points.vertex,
      entryPoint: 'vsGlint',
      buffers: [
        {
          arrayStride: BODY_PICK_GLINT_STRIDE,
          stepMode: 'instance',
          attributes: [
            ...points.vertex.buffers![0]!.attributes,
            { shaderLocation: 2, offset: 16, format: 'uint32' }, // bandClass
          ],
        },
      ],
    },
  };
}
