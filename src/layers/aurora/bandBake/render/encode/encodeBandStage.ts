import type { EncodeFn } from '../../../../../@types/rendering/EncodeFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { LEAD_STAGES } from '../../data/bandBake.constants';
import { fineStepHeld } from '../../utils/fineStepHeld';
import { bandStepsDue } from '../../utils/bandStepsDue';
import { dispatchBandStep } from '../dispatch/dispatchBandStep';
import { dispatchFineStep } from '../dispatch/dispatchFineStep';
import { dispatchMeasureLines } from '../dispatch/dispatchMeasureLines';
import { encodeBandStageKeep } from './encodeBandStageKeep';

/** A stage after the first: both flows run on together, then kept. */
export const encodeBandStage: EncodeFn<BandBakeDef, [run: BandBakeRun, stage: number]> = (
  encoder,
  baker,
  run,
  stage,
) => {
  const { stepsPerStage, bandStepsPerStage } = run;
  const leadSteps = LEAD_STAGES * stepsPerStage;
  const pass = encoder.beginComputePass({ label: `aurora-band-flow-${stage}` });
  const first = (stage - 1) * stepsPerStage;
  for (let done = first; done < first + stepsPerStage; done += 1) {
    dispatchFineStep(pass, baker, run, baker.resources.fineRiding, fineStepHeld(leadSteps + done));
    const due = bandStepsDue(done + 1, stepsPerStage, bandStepsPerStage);
    for (let at = bandStepsDue(done, stepsPerStage, bandStepsPerStage); at < due; at += 1) {
      dispatchBandStep(pass, baker, run);
    }
  }
  const held = fineStepHeld(leadSteps + first + stepsPerStage);
  dispatchMeasureLines(pass, baker, run, held, stage);
  pass.end();
  encodeBandStageKeep(encoder, baker, run, held, stage);
};
