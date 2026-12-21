import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { ConstellationsArtifact } from '../../@types/ConstellationsArtifact';
import type { ConstellationDef } from '../../@types/ConstellationDef';
import { clearDynamicBuffer } from '../../../../../services/gpu/resources/clearDynamicBuffer';
import { setDynamicBuffer } from '../../../../../services/gpu/resources/setDynamicBuffer';
import { constellationInstanceSet } from '../../utils/constellationInstanceSet';

/** Size the instance buffer from the artifact's segments; an empty artifact leaves it empty (nothing draws). */
export const uploadConstellations: JobFn<
  ConstellationDef,
  [artifact: ConstellationsArtifact],
  void
> = ({ device, resources }, artifact) => {
  const { data, segmentCount } = constellationInstanceSet(artifact);
  if (segmentCount === 0) clearDynamicBuffer(resources.instances);
  else setDynamicBuffer(device, resources.instances, data);
  return Promise.resolve();
};
