import type { Renderer } from '../../../../../../@types/rendering/Renderer';
import { resourcesFor } from '../../../../../../services/gpu/resources/resourcesFor';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import type { IsmStagingName } from '../../@types/IsmStagingName';

/** The named readback staging buffer, allocated on first ask. */
export function ismStaging(ism: Renderer<IsmMapDef>, name: IsmStagingName): GPUBuffer {
  return resourcesFor(ism.device, ism.resources.staging, name).buffer;
}
