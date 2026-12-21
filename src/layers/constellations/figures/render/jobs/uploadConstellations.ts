import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { ConstellationsArtifact } from '../../@types/ConstellationsArtifact';
import type { ConstellationDef } from '../../@types/ConstellationDef';
import { clearBuffer } from '../../../../../services/gpu/resources/clearBuffer';
import { setBufferData } from '../../../../../services/gpu/resources/setBufferData';
import { constellationInstanceSet } from '../../utils/constellationInstanceSet';

/** Size the instance buffer from the artifact's segments; an empty artifact leaves it empty (nothing draws). */
export const uploadConstellations: JobFn<
  ConstellationDef,
  [artifact: ConstellationsArtifact],
  void
> = ({ device, resources }, artifact) => {
  const { data, segmentCount } = constellationInstanceSet(artifact);
  if (segmentCount === 0) clearBuffer(resources.instances);
  else setBufferData(device, resources.instances, data);
  return Promise.resolve();
};
