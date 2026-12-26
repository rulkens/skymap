import { releaseKeyed } from '../../../resources/releaseKeyed';
import type { MeshBodyRenderer } from '../@types/MeshBodyRenderer';

/** Frees the environment BRDF; `drawMeshBody` draws nothing until `setEnvBrdf` runs again. */
export function clearEnvBrdf(meshes: MeshBodyRenderer): void {
  releaseKeyed(meshes.resources.envBrdf);
}
