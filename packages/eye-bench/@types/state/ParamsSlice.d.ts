import type { ParamValues } from '../params/ParamValues';
import type { CameraFlight } from '../camera/CameraFlight';

/** Every parameter's value and the focus move in flight. */
export type ParamsSlice = {
  values: ParamValues;
  flight: CameraFlight | null;
};
