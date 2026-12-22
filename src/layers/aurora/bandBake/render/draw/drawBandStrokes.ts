import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { BAND_STROKES_LAYOUT } from '../layouts/bandStrokesLayout';

/** The curtain lines as soft strokes, once per raster, summed. */
export const drawBandStrokes: DrawFn<
  BandBakeDef,
  [rasters: readonly GPUBuffer[], points: GPUBuffer, attributes: GPUBuffer, pointCount: number]
> = (pass, { device, pipelines }, rasters, points, attributes, pointCount) => {
  pass.setPipeline(pipelines.strokes);
  for (const raster of rasters) {
    pass.setBindGroup(0, bindGroup(device, BAND_STROKES_LAYOUT, { raster, points, attributes }));
    // Two instances per segment: the vertex stage draws the periodic copy.
    pass.draw(6, pointCount * 2);
  }
};
