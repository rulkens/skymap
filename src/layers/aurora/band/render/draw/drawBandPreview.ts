import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { sampler } from '../../../../../services/gpu/resources/sampler';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import type { AuroraBand } from '../../@types/AuroraBand';
import type { BandPreviewDef } from '../../@types/BandPreviewDef';
import type { BandPreviewScissor } from '../../@types/BandPreviewScissor';
import type { BandPreviewUniformValues } from '../../@types/BandPreviewUniformValues';
import { BAND_PREVIEW_LINES_LAYOUT } from '../layouts/bandPreviewLinesLayout';
import { BAND_PREVIEW_STRIP_LAYOUT } from '../layouts/bandPreviewStripLayout';
import { AURORA_WRAP_SAMPLER } from '../samplers/auroraWrapSampler';
import { BAND_PREVIEW_UNIFORMS } from '../uniforms/bandPreviewUniforms';

/** The strip, then both line sets over it, from `band`. */
export const drawBandPreview: DrawFn<
  BandPreviewDef,
  [values: BandPreviewUniformValues, band: AuroraBand, scissor: BandPreviewScissor]
> = (pass, preview, values, band, scissor) => {
  const { device, pipelines, resources } = preview;
  writeUniformBuffer(device, resources.uniforms, BAND_PREVIEW_UNIFORMS, values);
  pass.setPipeline(pipelines.strip);
  pass.setBindGroup(
    0,
    bindGroup(device, BAND_PREVIEW_STRIP_LAYOUT, {
      preview: resources.uniforms,
      bandFootprint: band.footprint,
      wrapSampler: sampler(device, AURORA_WRAP_SAMPLER),
    }),
  );
  pass.draw(6);
  pass.setScissorRect(scissor.x, scissor.y, scissor.width, scissor.height);
  pass.setPipeline(pipelines.lines);
  for (const lines of [resources.seededLines, resources.shownLines]) {
    pass.setBindGroup(
      0,
      bindGroup(device, BAND_PREVIEW_LINES_LAYOUT, {
        preview: resources.uniforms,
        points: band.linePoints,
        attributes: band.lineAttributes,
        lines,
      }),
    );
    // Two instances per segment: `vertexLines.wesl`.
    pass.draw(6, (band.pointCount - 1) * 2);
  }
  pass.setScissorRect(0, 0, values.viewportPx[0]!, values.viewportPx[1]!);
};
