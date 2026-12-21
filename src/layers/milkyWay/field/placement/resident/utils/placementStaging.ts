import type { Renderer } from '../../../../../../@types/rendering/Renderer';
import { resourcesFor } from '../../../../../../services/gpu/resources/resourcesFor';
import type { PlacementDef } from '../../@types/PlacementDef';
import type { PlacementStagingName } from '../../@types/PlacementStagingName';

/** The named probe staging buffer, allocated on first ask. */
export function placementStaging(
  placement: Renderer<PlacementDef>,
  name: PlacementStagingName,
): GPUBuffer {
  return resourcesFor(placement.device, placement.resources.staging, name).buffer;
}
