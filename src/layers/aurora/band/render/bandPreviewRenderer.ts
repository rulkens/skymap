import type { TargetFormatOptions } from '../../../../@types/rendering/TargetFormatOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import type { BandPreviewRenderer } from '../@types/BandPreviewRenderer';
import { SEEDED_LINE_SET, SHOWN_LINE_SET } from '../data/bandPreviewLineSets.constants';
import { bandPreviewLineSetBlock } from '../utils/bandPreviewLineSetBlock';
import { bandPreviewLinesPipeline } from './pipelines/bandPreviewLinesPipeline';
import { bandPreviewStripPipeline } from './pipelines/bandPreviewStripPipeline';
import { BAND_PREVIEW_LINE_SET_UNIFORMS } from './uniforms/bandPreviewLineSetUniforms';
import { BAND_PREVIEW_UNIFORMS } from './uniforms/bandPreviewUniforms';

/**
 * The Fluid debug view's strip, one stage of the baked band laid flat
 * along the bottom of the view for tuning the bake by eye (`shaders/aurora/bandPreview/`).
 */
export function createBandPreviewRenderer(
  device: GPUDevice,
  opts: TargetFormatOptions,
): BandPreviewRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'aurora-band-preview',
      pipelines: {
        strip: bandPreviewStripPipeline(opts),
        lines: bandPreviewLinesPipeline(opts),
      },
      resources: {
        uniforms: uniformBuffer(BAND_PREVIEW_UNIFORMS.size),
        seededLines: uniformBuffer(BAND_PREVIEW_LINE_SET_UNIFORMS.size, {
          initial: bandPreviewLineSetBlock(SEEDED_LINE_SET),
        }),
        shownLines: uniformBuffer(BAND_PREVIEW_LINE_SET_UNIFORMS.size, {
          initial: bandPreviewLineSetBlock(SHOWN_LINE_SET),
        }),
      },
    }),
  );
}
