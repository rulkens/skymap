import BLIT from '../../../../shaders/cubeFaceBlit/cubeFaceBlit.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TargetFormatOptions } from '../../../../../../@types/rendering/TargetFormatOptions';
import { CUBE_FACE_BLIT_LAYOUT } from '../layouts/cubeFaceBlitLayout';

export function cubeFaceBlitPipeline(opts: TargetFormatOptions): RenderPipelineSpec {
  return {
    label: 'cubeFaceBlit-pipeline',
    layout: [CUBE_FACE_BLIT_LAYOUT],
    vertex: { module: BLIT, entryPoint: 'vs' },
    // No blend and no depthStencil: the blit is the face's first, opaque draw
    // into a depthless COSMO capture step.
    fragment: { module: BLIT, entryPoint: 'fs', targets: [{ format: opts.targetFormat }] },
    primitive: { topology: 'triangle-list' },
  };
}
