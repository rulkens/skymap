import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { ConstellationsArtifact } from '../../@types/ConstellationsArtifact';
import type { ConstellationDef } from '../../@types/ConstellationDef';
import { clearBuffer } from '../../../../../services/gpu/resources/clearBuffer';
import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import { constellationInstanceSet } from '../../utils/constellationInstanceSet';
import { CONSTELLATION_VERTEX_LAYOUT } from '../layouts/constellationVertexLayout';

/** Size the instance buffer for the artifact's segments (`drawConstellations` fills it each frame); an empty artifact leaves it empty (nothing draws). */
export const uploadConstellations: JobFn<
  ConstellationDef,
  [artifact: ConstellationsArtifact],
  void
> = ({ device, resources }, artifact) => {
  const { segmentCount } = constellationInstanceSet(artifact);
  if (segmentCount === 0) clearBuffer(resources.instances);
  else {
    ensureBufferBytes(
      device,
      resources.instances,
      segmentCount * CONSTELLATION_VERTEX_LAYOUT[1].arrayStride,
    );
  }
  return Promise.resolve();
};
