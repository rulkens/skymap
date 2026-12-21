import type { MeshProbe } from '../../../../../@types/rendering/MeshProbe';
import type { MeshBodyRenderer } from '../@types/MeshBodyRenderer';

/** The probe minted with `setMesh`; null while `id` is not resident. */
export function meshProbeOf(meshes: MeshBodyRenderer, id: string): MeshProbe | null {
  return meshes.resources.meshes.get(id)?.probe ?? null;
}
