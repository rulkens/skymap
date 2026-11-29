import type { RootState } from '../../@types/store/RootState';
import { bandStepped } from '../camera/utils/bandStepped';
import { cameraOf } from '../params/utils/cameraOf';
import { parseParamsUrl } from '../params/utils/parseParamsUrl';
import { putCamera } from '../params/utils/putCamera';
import { sitesOf } from '../params/utils/sitesOf';

/** The store's seed: every table row at the link's value, or its default. The band test then
 * takes the camera over, so a `site` link the site's floors cannot hold opens on the body arm at
 * the same view, as a release leaves it. */
export function initialAppState(search: string): Partial<RootState> {
  const values = parseParamsUrl(search);
  const camera = cameraOf(values);
  const settled = bandStepped(camera, sitesOf(values));
  if (settled !== camera) putCamera(values, settled);
  return { params: { values, flight: null } };
}
