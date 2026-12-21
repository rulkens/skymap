import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { ContactShadowUniformValues } from '../../@types/ContactShadowUniformValues';
import type { MeshBodyDef } from '../../@types/MeshBodyDef';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { CONTACT_SHADOW_UNIFORMS } from '../../data/contactShadowUniforms.constants';
import { MESH_CONTACT_VERTEX_COUNT } from '../../data/meshContactVertexCount.constants';
import { MESH_CONTACT_LAYOUT } from '../layouts/meshContactLayout';

/**
 * Multiply `id`'s contact mask onto the target where `depthView`'s scene falls inside its box;
 * nothing for a body without one. Its own buffer per body, written right before its draw (the
 * `drawMeshBody` rule).
 */
export const drawMeshContactShadow: DrawFn<
  MeshBodyDef,
  [id: string, uniforms: ContactShadowUniformValues, depthView: GPUTextureView]
> = (pass, mesh, id, uniforms, depthView) => {
  const { device, pipelines, resources } = mesh;
  const contact = resources.contacts.cache.get(id);
  if (contact === undefined) return;
  writeUniformBuffer(device, contact.uniforms, CONTACT_SHADOW_UNIFORMS, uniforms);
  pass.setPipeline(pipelines.contact);
  pass.setBindGroup(
    0,
    cachedBindGroup(
      device,
      MESH_CONTACT_LAYOUT,
      contact.uniforms,
      contact.mask,
      resources.lutSampler,
      depthView,
    ),
  );
  pass.draw(MESH_CONTACT_VERTEX_COUNT);
};
