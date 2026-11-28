import type { ViewTarget } from '../../@types/camera/ViewTarget';
import type { RootState } from '../../@types/store/RootState';
import { bandStepped } from '../camera/utils/bandStepped';
import { cameraOf } from '../params/utils/cameraOf';
import { parseParamsUrl } from '../params/utils/parseParamsUrl';
import { putCamera } from '../params/utils/putCamera';

/** The store's seed: every table row at the link's value, or its default. A `site` link focuses
 * that site; the band test then takes the camera over, so a link the site's floors cannot hold
 * opens on the body arm at the same view, with the eye focused, as a release leaves it. */
export function initialAppState(search: string): Partial<RootState> {
  const values = parseParamsUrl(search);
  const camera = cameraOf(values);
  const settled = bandStepped(camera, camera.arm === 'site' ? camera.pose.siteId : 'eye');
  if (settled !== camera) putCamera(values, settled);
  const focus = (settled.arm === 'site' ? settled.pose.siteId : 'eye') as ViewTarget;
  return { params: { values, focus, flight: null } };
}
