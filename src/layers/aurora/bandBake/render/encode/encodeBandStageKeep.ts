import type { EncodeFn } from '../../../../../@types/rendering/EncodeFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { BAND_VEC2_BYTES } from '../../data/bandBake.constants';
import { dispatchKeepStage } from '../dispatch/dispatchKeepStage';

/** What every stage ends on: its dye and line points kept, and the flood's seeds cleared. */
export const encodeBandStageKeep: EncodeFn<
  BandBakeDef,
  [run: BandBakeRun, held: 0 | 1, stage: number]
> = (encoder, baker, run, held, stage) => {
  const pass = encoder.beginComputePass({ label: `aurora-band-keep-${stage}` });
  dispatchKeepStage(pass, baker, run, held, stage);
  pass.end();
  const bytes = run.output.pointCount * BAND_VEC2_BYTES;
  encoder.copyBufferToBuffer(run.points[held], 0, run.output.linePoints, stage * bytes, bytes);
  encoder.clearBuffer(run.work.seeds);
};
