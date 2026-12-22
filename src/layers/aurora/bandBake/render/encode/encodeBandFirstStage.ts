import type { EncodeFn } from '../../../../../@types/rendering/EncodeFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { LEAD_STAGES } from '../../data/bandBake.constants';
import { fineStepHeld } from '../../utils/fineStepHeld';
import { dispatchDyeSeed } from '../dispatch/dispatchDyeSeed';
import { dispatchFineStep } from '../dispatch/dispatchFineStep';
import { dispatchFlowSeed } from '../dispatch/dispatchFlowSeed';
import { dispatchMeasureLines } from '../dispatch/dispatchMeasureLines';
import { dispatchShearSeed } from '../dispatch/dispatchShearSeed';
import { encodeBandStageKeep } from './encodeBandStageKeep';
import { encodeBandStrokes } from './encodeBandStrokes';

/** Stage 0: both flows seeded, the fine one run a lead with the band's held still, then kept. */
export const encodeBandFirstStage: EncodeFn<BandBakeDef, [run: BandBakeRun]> = (
  encoder,
  baker,
  run,
) => {
  const { resources } = baker;
  let pass = encoder.beginComputePass({ label: 'aurora-band-flow-0' });
  dispatchFlowSeed(pass, baker, run);
  // The shear seed reads this field.
  dispatchMeasureLines(pass, baker, run, 0, 0);
  pass.end();

  // The one tile twice: first where the shear is, then the dye.
  encodeBandStrokes(encoder, baker, run, [resources.shearRaster]);
  pass = encoder.beginComputePass({ label: 'aurora-band-shear-seed' });
  dispatchShearSeed(pass, baker, run);
  pass.end();
  encodeBandStrokes(encoder, baker, run, [resources.dyeRaster, resources.coreRaster]);
  pass = encoder.beginComputePass({ label: 'aurora-band-lead' });
  dispatchDyeSeed(pass, baker, run);
  const leadSteps = LEAD_STAGES * run.stepsPerStage;
  for (let step = 0; step < leadSteps; step += 1) {
    dispatchFineStep(pass, baker, run, resources.fineLeading, fineStepHeld(step));
  }
  pass.end();

  // The lead moved the lines: the first stage's field is theirs, measured afresh.
  const held = fineStepHeld(leadSteps);
  encoder.clearBuffer(run.work.seeds);
  pass = encoder.beginComputePass({ label: 'aurora-band-lead-field' });
  dispatchMeasureLines(pass, baker, run, held, 0);
  pass.end();
  encodeBandStageKeep(encoder, baker, run, held, 0);
};
