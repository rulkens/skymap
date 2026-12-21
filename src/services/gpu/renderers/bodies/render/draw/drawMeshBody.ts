import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { MeshBodyDef } from '../../@types/MeshBodyDef';
import type { MeshBodyUniformValues } from '../../@types/MeshBodyUniformValues';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { MESH_BODY_UNIFORMS } from '../../data/meshBodyUniforms';
import { drawMesh } from '../../../../resources/drawMesh';
import { textureView } from '../../../../resources/textureView';
import { ensureMeshShadowMap } from '../../utils/ensureMeshShadowMap';
import { meshShadowMapView } from '../../utils/meshShadowMapView';
import { MESH_BODY_LAYOUT } from '../layouts/meshBodyLayout';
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
  const res = resources.meshes.cache.get(id);
  if (res === undefined) return;
  writeUniformBuffer(device, res.uniforms, MESH_BODY_UNIFORMS, uniforms);
  pass.setPipeline(pipelines.body);
  // Binding 1 is vacant: the sampler lives in group 1.
  pass.setBindGroup(
    0,
    cachedBindGroup(
      device,
      MESH_BODY_LAYOUT,
      res.uniforms,
      null,
      res.albedo,
      res.metalRough,
      res.normalMap,
      textureView(res.probeCube, { dimension: 'cube' }),
    ),
  );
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
      meshShadowMapView(ensureMeshShadowMap(mesh)),
      resources.shadowSampler,
    ),
  );
  drawMesh(pass, res.geometry);
};
