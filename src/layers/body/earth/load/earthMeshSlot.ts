import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { CubeSphereMesh } from '../../../../@types/math/CubeSphereMesh';
import type { EarthRenderer } from '../@types/EarthRenderer';
import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { runTask } from '../../../../services/taskPool/runTask';
import { EARTH_CUBESPHERE_FACE_RESOLUTION } from '../data/earthCubesphereFaceResolution.constants';
import { uploadEarthMesh } from '../render/jobs/uploadEarthMesh';

/** Earth's cube-sphere, built in a worker; the commit fills the renderer's empty mesh and wakes a frame. */
export function createEarthMeshSlot(
  earth: EarthRenderer,
  requestRender: () => void,
): AssetSlot<CubeSphereMesh, void> {
  return createAssetSlot({
    name: 'earth-mesh',
    fetch: () => runTask('earthMesh', EARTH_CUBESPHERE_FACE_RESOLUTION),
    commit: async (mesh) => {
      await uploadEarthMesh(earth, mesh);
      requestRender();
    },
  });
}
