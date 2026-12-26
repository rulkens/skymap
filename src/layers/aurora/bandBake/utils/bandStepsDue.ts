/** The band solver's steps due once `fineSteps` kept-stage fine steps have run: it keeps pace,
 *  its steps spread evenly over the fine ones. */
export function bandStepsDue(
  fineSteps: number,
  stepsPerStage: number,
  bandStepsPerStage: number,
): number {
  return Math.round((fineSteps * bandStepsPerStage) / stepsPerStage);
}
