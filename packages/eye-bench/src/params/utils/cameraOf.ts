import type { SurfaceSiteId } from '../../../../../src/@types/scene/SurfaceSiteId';
import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { ParamValues } from '../../../@types/params/ParamValues';
import { MM_PER_M } from '../../camera/data/mmPerM.constant';
import { poseOf } from './poseOf';

const DEG = Math.PI / 180;

/** The camera rows as the arm that holds the camera: a `site` row names the site arm's site. */
export function cameraOf(values: ParamValues): BenchCamera {
  if (values.siteId === '') return { arm: 'body', pose: poseOf(values) };
  return {
    arm: 'site',
    pose: {
      siteId: values.siteId as SurfaceSiteId,
      headingRad: (values.headingDeg as number) * DEG,
      elevationRad: (values.elevationDeg as number) * DEG,
      rangeM: (values.rangeMm as number) / MM_PER_M,
      panM: [
        (values.panEastMm as number) / MM_PER_M,
        (values.panNorthMm as number) / MM_PER_M,
        (values.panUpMm as number) / MM_PER_M,
      ],
    },
  };
}
