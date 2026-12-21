import type { Resourced } from '../../../../../../@types/rendering/Resourced';
import type { Renderer } from '../../../../../../@types/rendering/Renderer';
import { resourcesFor } from '../../../../../../services/gpu/resources/resourcesFor';
import type { PlacementDef } from '../../@types/PlacementDef';
import type { PlacementScanKey } from '../../@types/PlacementScanKey';

/** The tier's CDF scan buffers, allocated on first ask. */
export function placementScan(placement: Resourced<PlacementDef>, key: PlacementScanKey) {
  return resourcesFor(placement.device, placement.resources.scans, key);
}
