import { mat4 } from 'wgpu-matrix';
import type { ShellMesh } from '../../@types/ShellMesh';
import { FRAME_TO_WORLD } from '../../../../data/frameToWorld';
import { SCALE_UNITS } from '../../../../data/scaleUnits';

const cache = new WeakMap<ShellMesh, Float32Array>();

/**
 * FRAME_TO_WORLD[frame] x translate(centrePc x PC_TO_MPC) x scale(PC_TO_MPC), composed with
 * wgpu-matrix's post-multiply convention (`translate`/`scale` append to the right of their
 * `dst`). Fixed for a mesh's life, so built once per mesh.
 */
export function localBubbleModelMatrix(mesh: ShellMesh): Float32Array {
  const cached = cache.get(mesh);
  if (cached) return cached;
  const pcToMpc = SCALE_UNITS.PC_TO_MPC;
  const model = mat4.copy(FRAME_TO_WORLD[mesh.frame]);
  const [x, y, z] = mesh.centrePc;
  mat4.translate(model, [x * pcToMpc, y * pcToMpc, z * pcToMpc], model);
  mat4.scale(model, [pcToMpc, pcToMpc, pcToMpc], model);
  cache.set(mesh, model as Float32Array);
  return model as Float32Array;
}
