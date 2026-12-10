import type { FrameNeedsRenderInputs } from '../../../../@types/render/FrameNeedsRenderInputs';

export function frameNeedsRender(inputs: FrameNeedsRenderInputs): boolean {
  return (
    inputs.dirty ||
    inputs.stepLanded ||
    (inputs.pathTracerOn && inputs.pathTracerSampleCount < inputs.pathTracerSampleCap) ||
    inputs.nowMs < inputs.holdUntilMs
  );
}
