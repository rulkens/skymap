import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { MeshBodyDef } from '../../@types/MeshBodyDef';
import type { MeshBodyUniformValues } from '../../@types/MeshBodyUniformValues';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { MESH_BODY_UNIFORMS } from '../../data/meshBodyUniforms';
import { ensureMeshShadowMap } from '../../utils/ensureMeshShadowMap';
import { MESH_GLOBAL_LAYOUT } from '../layouts/meshGlobalLayout';
import { MESH_HORIZON_LAYOUT } from '../layouts/meshHorizonLayout';

/**
 * Draw `id`'s mesh with `uniforms`; nothing while it is not resident. `envBrdfLut` is the
 * split-sum LUT loaded once at boot and shared by every body; `horizonAtlas` the host's horizon
 * tile atlas the uniforms' rect addresses, null off the ground. Writes THIS id's own uniform
 * buffer immediately before its draw: interleaving `writeBuffer` with `submit` does not
 * preserve order, so a shared buffer would let a later body's write decide this body's matrix.
 */
export const drawMeshBody: DrawFn<
  MeshBodyDef,
  [
    id: string,
    uniforms: MeshBodyUniformValues,
    envBrdfLut: GPUTexture,
    horizonAtlas: GPUTextureView | null,
  ]
> = (pass, mesh, id, uniforms, envBrdfLut, horizonAtlas) => {
  const { device, pipelines, resources } = mesh;
  const res = resources.meshes.get(id);
  if (res === undefined) return;
  writeUniforms(MESH_BODY_UNIFORMS, resources.bodyScratch, uniforms);
  device.queue.writeBuffer(
    res.uniformBuffer,
    0,
    resources.bodyScratch as GPUAllowSharedBufferSource,
  );
  pass.setPipeline(pipelines.body);
  pass.setBindGroup(0, res.bindGroup);
  pass.setBindGroup(
    1,
    cachedBindGroup(
      device,
      MESH_GLOBAL_LAYOUT,
      resources.bodySampler,
      envBrdfLut,
      resources.lutSampler,
    ),
  );
  // Off the ground the stand-in is bound: every rect is zero there and the lookup reads nothing.
  pass.setBindGroup(
    2,
    cachedBindGroup(
      device,
      MESH_HORIZON_LAYOUT,
      horizonAtlas ?? resources.horizonStandIn,
      ensureMeshShadowMap(mesh).view,
      resources.shadowSampler,
    ),
  );
  for (let slot = 0; slot < res.vertexBuffers.length; slot++) {
    pass.setVertexBuffer(slot, res.vertexBuffers[slot]!);
  }
  pass.setIndexBuffer(res.indexBuffer, 'uint32');
  pass.drawIndexed(res.indexCount);
};
