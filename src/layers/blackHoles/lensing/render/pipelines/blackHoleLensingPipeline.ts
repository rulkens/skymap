import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { BlackHoleLensingRendererOptions } from '../../@types/BlackHoleLensingRendererOptions';
import VERTEX from '../../../../../services/gpu/shaders/bodies/blackHoleLensing/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/blackHoleLensing/fragment.wesl?static';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { BLACK_HOLE_LENSING_LAYOUT } from '../layouts/blackHoleLensingLayout';

export function blackHoleLensingPipeline(
  opts: BlackHoleLensingRendererOptions,
): RenderPipelineSpec {
  return {
    label: 'black-hole-lensing-pipeline',
    layout: [BLACK_HOLE_LENSING_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: PREMULTIPLIED_OVER_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
    // NO depthStencil: the hdr target has no depth attachment.
  };
}
