import type { ViewTarget } from '../../@types/camera/ViewTarget';
import type { RootState } from '../../@types/store/RootState';
import { bandStepped } from '../camera/utils/bandStepped';
import { cameraOf } from '../params/utils/cameraOf';
import { parseParamsUrl } from '../params/utils/parseParamsUrl';
import { putCamera } from '../params/utils/putCamera';

/** The store's seed: every table row at the link's value, or its default. A `site` link focuses
 * that site; the band test then takes the camera over, so a link the site's floors cannot hold
 * opens on the body arm at the same view. */
export function initialAppState(search: string): Partial<RootState> {
  const values = parseParamsUrl(search);
  const focus = (values.siteId === '' ? 'eye' : values.siteId) as ViewTarget;
  const camera = cameraOf(values);
  const settled = bandStepped(camera, focus);
  if (settled !== camera) putCamera(values, settled);
  return { params: { values, focus, flight: null } };
}
