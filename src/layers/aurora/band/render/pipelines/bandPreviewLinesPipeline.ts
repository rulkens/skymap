import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TargetFormatOptions } from '../../../../../@types/rendering/TargetFormatOptions';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../../services/gpu/lib/blendStates';
import VERTEX from '../../../../../services/gpu/shaders/aurora/bandPreview/vertexLines.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/aurora/bandPreview/fragmentLines.wesl?static';
import { BAND_PREVIEW_LINES_LAYOUT } from '../layouts/bandPreviewLinesLayout';

/** The curtain lines over the strip, as geometry from the bake's own points. */
export function bandPreviewLinesPipeline(opts: TargetFormatOptions): RenderPipelineSpec {
  return {
    label: 'aurora-band-preview-lines',
    layout: [BAND_PREVIEW_LINES_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: PREMULTIPLIED_OVER_BLEND }],
    },
  };
}
