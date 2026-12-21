import type { FlowSettings } from '../../@types/FlowSettings';

/** The WESL `IntegratorParams.mode` / `Cam.mode` u32 per mode. */
export const FLOW_MODE_CODE: Readonly<Record<FlowSettings['mode'], number>> = {
  advect: 0,
  streamline: 1,
};
