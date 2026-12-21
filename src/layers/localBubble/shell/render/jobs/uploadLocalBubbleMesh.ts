import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { ShellMesh } from '../../../@types/ShellMesh';
import type { LocalBubbleDef } from '../../@types/LocalBubbleDef';
import { setDynamicBuffer } from '../../../../../services/gpu/resources/setDynamicBuffer';

/** Replace the shell's three buffers with `mesh`'s; the caller (the slot commit) holds `mesh` for drawing. */
export const uploadLocalBubbleMesh: JobFn<LocalBubbleDef, [mesh: ShellMesh], void> = (
  { device, resources },
  mesh,
) => {
  setDynamicBuffer(device, resources.positions, mesh.positions);
  setDynamicBuffer(device, resources.normals, mesh.normals);
  setDynamicBuffer(device, resources.indices, mesh.indices);
  return Promise.resolve();
};
