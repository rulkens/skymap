/** Which of the two point and dye buffers holds them after `fineStepsRun` fine steps of a bake:
 *  each step reads one and writes the other. */
export function fineStepHeld(fineStepsRun: number): 0 | 1 {
  return (fineStepsRun % 2) as 0 | 1;
}
