import type { ParamValues } from '../params/ParamValues';
import type { CameraFlight } from '../camera/CameraFlight';
import type { ViewTarget } from '../camera/ViewTarget';

/** Every parameter's value, the focus the site arm engages on, and the focus move in flight. */
export type ParamsSlice = {
  values: ParamValues;
  focus: ViewTarget;
  flight: CameraFlight | null;
};
