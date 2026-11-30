import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { ParamId } from '../../../@types/params/ParamId';
import type { ParamValues } from '../../../@types/params/ParamValues';
import type { ValueParam } from '../../../@types/params/ValueParam';
import { MM_PER_M } from '../../camera/data/mmPerM.constant';
import { clampParamValue } from './clampParamValue';
import { defaultParamValues } from './defaultParamValues';
import { paramOf } from './paramOf';

const DEG = Math.PI / 180;
const CAMERA_IDS = [
  'yawDeg',
  'pitchDeg',
  'rollDeg',
  'distMm',
  'targetXMm',
  'targetYMm',
  'targetZMm',
  'siteId',
  'headingDeg',
  'elevationDeg',
  'rangeMm',
  'panEastMm',
  'panNorthMm',
  'panUpMm',
] as const satisfies readonly ParamId[];

function put(values: ParamValues, id: ParamId, value: number): void {
  values[id] = clampParamValue(paramOf(id) as ValueParam, value);
}

/** Writes the camera into its arm's rows, clamped, and puts the other arm's rows back to their
 * defaults, so a link carries only the arm that holds the camera. */
export function putCamera(values: ParamValues, camera: BenchCamera): void {
  const defaults = defaultParamValues();
  for (const id of CAMERA_IDS) values[id] = defaults[id];
  if (camera.arm === 'body') {
    const { yawDeg, pitchDeg, rollDeg, distMm, panMm } = camera.pose;
    put(values, 'yawDeg', yawDeg);
    put(values, 'pitchDeg', pitchDeg);
    put(values, 'rollDeg', rollDeg);
    put(values, 'distMm', distMm);
    put(values, 'targetXMm', panMm[0]);
    put(values, 'targetYMm', panMm[1]);
    put(values, 'targetZMm', panMm[2]);
    return;
  }
  const { siteId, headingRad, elevationRad, rangeM, panM = [0, 0, 0] } = camera.pose;
  values.siteId = siteId;
  put(values, 'headingDeg', headingRad / DEG);
  put(values, 'elevationDeg', elevationRad / DEG);
  put(values, 'rangeMm', rangeM * MM_PER_M);
  put(values, 'panEastMm', panM[0] * MM_PER_M);
  put(values, 'panNorthMm', panM[1] * MM_PER_M);
  put(values, 'panUpMm', panM[2] * MM_PER_M);
}
