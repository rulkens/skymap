import type { MeshAsset } from '../../../../../../@types/data/mesh/MeshAsset';
import type { MeshShadowLedger } from '../../../../../../@types/rendering/MeshShadowLedger';
import type { JobFn } from '../../../../../../@types/rendering/JobFn';
import { renderPipeline } from '../../../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { pipelineReady } from '../../../../../../../packages/shared/src/services/gpu/pipelines/pipelineReady';
import { MESH_TEXTURE_SLOTS } from '../../../../../../data/mesh/meshTextureSlots';
import { PROBE_PREFILTER_PIPELINE } from '../../../../lib/prefilterCubeGgxPipelines';
import { mipChainPipeline } from '../../../../lib/mipChainPipelines';
import { resourcesFor } from '../../../../resources/resourcesFor';
import type { MeshBodyDef } from '../../@types/MeshBodyDef';
import { clearMesh } from '../../utils/clearMesh';
import { uploadMeshTexture } from '../../utils/uploadMeshTexture';

/** Uploads a mesh body's model (geometry and textures) as `id`, replacing the old one. Resolves once it can draw. */
export const setMesh: JobFn<
  MeshBodyDef,
  [id: string, asset: MeshAsset, ledger: MeshShadowLedger],
  void
> = async (mesh, id, asset, ledger) => {
  const { device, resources } = mesh;
  const mipPipelines = await Promise.all(
    MESH_TEXTURE_SLOTS.map((slot) => renderPipeline(device, mipChainPipeline(slot.format))),
  );
  clearMesh(mesh, id, ledger);
  // No await from here on, so no frame sees the record before its textures are filled.
  const res = resourcesFor(device, resources.meshes, id, asset);
  try {
    res.boundingRadiusM[0] = asset.boundingRadiusM;
    MESH_TEXTURE_SLOTS.forEach((slot, i) =>
      uploadMeshTexture(device, res[slot.field], asset[slot.field], mipPipelines[i]!),
    );
    if (asset.contactShadow) {
      const contact = resourcesFor(device, resources.contacts, id, asset.contactShadow);
      device.queue.copyExternalImageToTexture(
        { source: asset.contactShadow },
        { texture: contact.mask },
        [asset.contactShadow.width, asset.contactShadow.height, 1],
      );
    }
  } catch (error) {
    // A half-filled mesh must not stay resident.
    clearMesh(mesh, id, ledger);
    throw error;
  }
  // The first capture's prefilter fetches this pipeline, so start it with the mesh.
  pipelineReady(device, PROBE_PREFILTER_PIPELINE);
};
