import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TargetFormatOptions } from '../../../../../@types/rendering/TargetFormatOptions';
import VERTEX from '../../../../../services/gpu/shaders/aurora/bandPreview/vertexStrip.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/aurora/bandPreview/fragmentStrip.wesl?static';
import { BAND_PREVIEW_STRIP_LAYOUT } from '../layouts/bandPreviewStripLayout';

/** One stage of the baked band laid flat along the bottom of the view. */
export function bandPreviewStripPipeline(opts: TargetFormatOptions): RenderPipelineSpec {
  return {
    label: 'aurora-band-preview-strip',
    layout: [BAND_PREVIEW_STRIP_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat }],
    },
  };
}
