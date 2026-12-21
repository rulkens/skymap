import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { sampler } from '../../../../../services/gpu/resources/sampler';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import type { AuroraBand } from '../../@types/AuroraBand';
import type { BandPreviewDef } from '../../@types/BandPreviewDef';
import type { BandPreviewUniformValues } from '../../@types/BandPreviewUniformValues';
import { BAND_PREVIEW_LINES_LAYOUT } from '../layouts/bandPreviewLinesLayout';
import { BAND_PREVIEW_STRIP_LAYOUT } from '../layouts/bandPreviewStripLayout';
import { BAND_PREVIEW_SAMPLER } from '../samplers/bandPreviewSampler';
import { BAND_PREVIEW_UNIFORMS } from '../uniforms/bandPreviewUniforms';

/** The strip, then both line sets over it, from `band`. */
export const drawBandPreview: DrawFn<
  BandPreviewDef,
  [values: BandPreviewUniformValues, band: AuroraBand]
> = (pass, preview, values, band) => {
  const { device, pipelines, resources } = preview;
  writeUniformBuffer(device, resources.uniforms, BAND_PREVIEW_UNIFORMS, values);
  pass.setPipeline(pipelines.strip);
  pass.setBindGroup(
    0,
    bindGroup(device, BAND_PREVIEW_STRIP_LAYOUT, {
      preview: resources.uniforms,
      bandFootprint: band.footprint,
      wrapSampler: sampler(device, BAND_PREVIEW_SAMPLER),
    }),
  );
  pass.draw(6);
  // The lines' copies round the periodic axis run past the strip's ends: cut them there.
  const [widthPx, heightPx] = [values.viewportPx[0]!, values.viewportPx[1]!];
  const stripWidth = Math.min(widthPx, Math.round(values.stripWidthPx));
  const stripHeight = Math.min(
    heightPx,
    Math.ceil(((stripWidth * band.size[1]) / band.size[0]) * values.zoom),
  );
  pass.setScissorRect(0, heightPx - stripHeight, stripWidth, stripHeight);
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
  pass.setScissorRect(0, 0, widthPx, heightPx);
};
