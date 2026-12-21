/**
 * cubeFaceBlitRenderer — a covering triangle that paints the current colour
 * attachment with a cube sampled through a basis (`shaders/cubeFaceBlit`). One
 * uniform buffer, rewritten per draw: a capture face is its own command buffer
 * (`renderFrame`), so no second write lands before this one's submit.
 */

import type { CubeFaceBlitRenderer } from '../../../../../@types/rendering/CubeFaceBlitRenderer';
import type { TargetFormatOptions } from '../../../../../@types/rendering/TargetFormatOptions';
import BLIT from '../../../shaders/cubeFaceBlit/cubeFaceBlit.wesl?static';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { scratch } from '../../../resources/scratch';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { CUBE_FACE_BLIT_SAMPLER } from '../data/cubeFaceBlitSampler';
import { cubeFaceBlitPipeline } from './pipelines/cubeFaceBlitPipeline';

export function createCubeFaceBlitRenderer(
  device: GPUDevice,
  opts: TargetFormatOptions,
): CubeFaceBlitRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'cubeFaceBlit',
      specs: { blit: cubeFaceBlitPipeline(opts) },
      resources: {
        uniforms: uniformBuffer('cubeFaceBlit-uniform', BLIT.structs.BlitUniforms.uniform.size),
        scratch: scratch('cubeFaceBlit-scratch', {
          floats: BLIT.structs.BlitUniforms.uniform.size / 4,
        }),
        sampler: CUBE_FACE_BLIT_SAMPLER,
      },
    }),
  );
}
