import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { ShellMesh } from '../../../@types/ShellMesh';
import type { LocalBubbleDef } from '../../@types/LocalBubbleDef';
import { setBufferData } from '../../../../../services/gpu/resources/setBufferData';

/** Replace the shell's three buffers with `mesh`'s; the caller (the slot commit) holds `mesh` for drawing. */
export const uploadLocalBubbleMesh: JobFn<LocalBubbleDef, [mesh: ShellMesh], void> = (
  { device, resources },
  mesh,
) => {
  setBufferData(device, resources.positions, mesh.positions);
  setBufferData(device, resources.normals, mesh.normals);
  setBufferData(device, resources.indices, mesh.indices);
  return Promise.resolve();
};
