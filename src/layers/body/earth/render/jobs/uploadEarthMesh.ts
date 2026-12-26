import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { CubeSphereMesh } from '../../../../../@types/math/CubeSphereMesh';
import type { EarthDef } from '../../@types/EarthDef';
import { setBufferData } from '../../../../../services/gpu/resources/setBufferData';

/** Fill the globe's four buffers; until this runs they hold nothing and `drawEarth` draws nothing. */
export const uploadEarthMesh: JobFn<EarthDef, [mesh: CubeSphereMesh], void> = (
  { device, resources },
  mesh,
) => {
  setBufferData(device, resources.positions, mesh.positions);
  setBufferData(device, resources.uvs, mesh.uvs);
  setBufferData(device, resources.tangents, mesh.tangents);
  setBufferData(device, resources.indices, mesh.indices);
  return Promise.resolve();
};
