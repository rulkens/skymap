import type { MeshAsset } from '../../../../../../@types/data/mesh/MeshAsset';
import type { MeshResources } from '../../../../../../@types/rendering/MeshResources';
import type { JobFn } from '../../../../../../@types/rendering/JobFn';
import { renderPipeline } from '../../../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { MESH_TEXTURE_SLOTS } from '../../../../../../data/mesh/meshTextureSlots';
import { MESH_VERTEX_SLOTS } from '../../../../../../data/mesh/meshVertexSlots';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { mipChainPipeline } from '../../../../lib/mipChainPipelines';
import type { MeshBodyDef } from '../../@types/MeshBodyDef';
import { MESH_BODY_UNIFORMS } from '../../data/meshBodyUniforms';
import { MESH_PROBE_BINDING } from '../../data/meshProbeBinding';
import { clearMesh } from '../../utils/clearMesh';
import { mintMeshProbe } from '../../utils/mintMeshProbe';
import { uploadMeshContactMask } from '../../utils/uploadMeshContactMask';
import { uploadMeshTexture } from '../../utils/uploadMeshTexture';
import { MESH_BODY_LAYOUT } from '../layouts/meshBodyLayout';
import { gpuBuffer } from '../../../../resources/gpuBuffer';

/**
 * Upload `asset` as `id`'s mesh, replacing any it had. Albedo is sRGB; the metal-rough and
 * normal maps are LINEAR `rgba8unorm`: an sRGB decode would corrupt slope and roughness data.
 * Resolves once the mip blits are compiled and the textures filled: a mesh is resident only then.
 */
export const setMesh: JobFn<MeshBodyDef, [id: string, asset: MeshAsset], void> = async (
  mesh,
  id,
  asset,
) => {
  const { device, resources } = mesh;
  const mipPipelines = await Promise.all(
    MESH_TEXTURE_SLOTS.map((slot) => renderPipeline(device, mipChainPipeline(slot.format))),
  );
  // Drop the entry BEFORE rebuilding: a throw below would otherwise leave it resident over destroyed buffers.
  clearMesh(mesh, id);

  const vertexBuffers = MESH_VERTEX_SLOTS.map((slot) => {
    const data = asset[slot.field];
    return gpuBuffer(device, `meshBody-${slot.field}-${id}`, GPUBufferUsage.VERTEX, data);
  });
  const indexBuffer = gpuBuffer(
    device,
    `meshBody-index-${id}`,
    GPUBufferUsage.INDEX,
    asset.indices,
  );

  const textures = MESH_TEXTURE_SLOTS.map((slot, i) =>
    uploadMeshTexture(
      device,
      `meshBody-${slot.field}-${id}`,
      slot.format,
      asset[slot.field],
      mipPipelines[i]!,
    ),
  );
  const probe = mintMeshProbe(device, id);
  const uniformBuffer = gpuBuffer(
    device,
    `meshBody-uniform-${id}`,
    GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    MESH_BODY_UNIFORMS.size,
  );
  const resident: MeshResources = {
    boundingRadiusM: asset.boundingRadiusM,
    vertexBuffers,
    indexBuffer,
    indexCount: asset.indexCount,
    textures,
    probe,
    uniformBuffer,
    contactShadow: asset.contactShadow && uploadMeshContactMask(device, id, asset.contactShadow),
    // Binding 1 is vacant (see MESH_BODY_LAYOUT), so this one cannot go through `cachedBindGroup`.
    bindGroup: device.createBindGroup({
      label: `meshBody-bg-${id}`,
      layout: bindGroupLayout(device, MESH_BODY_LAYOUT),
      entries: [
        { binding: 0, resource: { buffer: uniformBuffer } },
        ...MESH_TEXTURE_SLOTS.map((slot, i) => ({
          binding: slot.binding,
          resource: textures[i]!.createView(),
        })),
        {
          binding: MESH_PROBE_BINDING,
          resource: probe.cube.createView({
            label: `meshBody-probe-view-${id}`,
            dimension: 'cube',
          }),
        },
      ],
    }),
  };
  resources.meshes.set(id, resident);
};
