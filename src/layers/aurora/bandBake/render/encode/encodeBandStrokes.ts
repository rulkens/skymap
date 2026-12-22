import type { EncodeFn } from '../../../../../@types/rendering/EncodeFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { drawBandStrokes } from '../draw/drawBandStrokes';

/** Rasters the seeded lines into the strokes tile, clearing what it held. */
export const encodeBandStrokes: EncodeFn<
  BandBakeDef,
  [run: BandBakeRun, rasters: readonly GPUBuffer[]]
> = (encoder, baker, run, rasters) => {
  const pass = encoder.beginRenderPass({
    label: 'aurora-band-strokes',
    colorAttachments: [{ view: run.work.strokes.createView(), loadOp: 'clear', storeOp: 'store' }],
  });
  const { lineAttributes, pointCount } = run.output;
  // Before any fine step, so the points are in the first buffer, as seeded.
  drawBandStrokes(pass, baker, rasters, run.points[0], lineAttributes, pointCount);
  pass.end();
};
