import type { InputStep } from '../../../shared/src/@types/camera/input/InputStep';
import { orbitBy, panBy, zoomBy } from '../state/params/paramsSlice';
import type { AppDispatch } from '../../@types/store/AppDispatch';

/** Routes a frame's drained gesture steps to the pose slice, as the workbench's drain does for
 * its camera: a `pan` drag (right or middle button) pans, any other drag orbits, a zoom zooms. */
export function applyInputSteps(steps: readonly InputStep[], dispatch: AppDispatch): void {
  for (const step of steps) {
    if (step.kind === 'drag') {
      const delta = {
        dxPx: step.endPx[0] - step.startPx[0],
        dyPx: step.endPx[1] - step.startPx[1],
      };
      dispatch(step.mode === 'pan' ? panBy(delta) : orbitBy(delta));
    } else if (step.kind === 'zoom') {
      dispatch(zoomBy(step.factor));
    }
  }
}
