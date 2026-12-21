import type { MeshProbe } from '../../../../../@types/rendering/MeshProbe';
import type { MeshBodyRenderer } from '../@types/MeshBodyRenderer';

/** The probe minted with `setMesh`; null while `id` is not resident. */
export function meshProbeOf(meshes: MeshBodyRenderer, id: string): MeshProbe | null {
  const res = meshes.resources.meshes.cache.get(id);
  return res === undefined ? null : { cube: res.probeCube, depth: res.probeDepth };
}
