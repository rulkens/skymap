import type { EnvBrdfTable } from '../../../../../../@types/rendering/EnvBrdfTable';
import type { JobFn } from '../../../../../../@types/rendering/JobFn';
import { resourcesFor } from '../../../../resources/resourcesFor';
import type { MeshBodyDef } from '../../@types/MeshBodyDef';
import { MESH_ENV_BRDF_KEY } from '../../data/meshEnvBrdfKey.constants';
import { clearEnvBrdf } from '../../utils/clearEnvBrdf';

/** Uploads the environment BRDF every mesh body is shaded with, replacing the old one. */
export const setEnvBrdf: JobFn<MeshBodyDef, [table: EnvBrdfTable], void> = async (mesh, table) => {
  clearEnvBrdf(mesh);
  resourcesFor(mesh.device, mesh.resources.envBrdf, MESH_ENV_BRDF_KEY, table);
};
