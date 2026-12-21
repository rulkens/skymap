import type { CubeSphereMesh } from '../../../../@types/math/CubeSphereMesh';
import type { EarthRenderer } from '../@types/EarthRenderer';
import { replaceMeshBuffers } from '../../../../services/gpu/resources/replaceMeshBuffers';

/** Upload the cube-sphere into Earth's mesh; until it runs the renderer's mesh is empty and draws nothing. */
export function setEarthMesh(earth: EarthRenderer, mesh: CubeSphereMesh): void {
  replaceMeshBuffers(earth.device, earth.resources.mesh, mesh, 'earth.mesh');
}
