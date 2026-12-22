import type { EncodeFn } from '../../../../../@types/rendering/EncodeFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { BAND_FRAMES } from '../../../band/data/auroraBand.constants';
import { dispatchDyeReach } from '../dispatch/dispatchDyeReach';

/** Every stage of the footprint, from the kept dye. */
export const encodeDyeReach: EncodeFn<BandBakeDef, [run: BandBakeRun]> = (encoder, baker, run) => {
  const pass = encoder.beginComputePass({ label: 'aurora-band-footprint' });
  for (let stage = 0; stage < BAND_FRAMES; stage += 1) dispatchDyeReach(pass, baker, run, stage);
  pass.end();
};
