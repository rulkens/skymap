import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { ContactShadowUniformValues } from '../../@types/ContactShadowUniformValues';
import type { MeshBodyDef } from '../../@types/MeshBodyDef';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { CONTACT_SHADOW_UNIFORMS } from '../uniforms/contactShadowUniforms';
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
    bindGroup(device, MESH_CONTACT_LAYOUT, {
      uniforms: contact.uniforms,
      contactTexture: contact.mask,
      contactSampler: resources.lutSampler,
      sceneDepth: depthView,
    }),
  );
  pass.draw(MESH_CONTACT_VERTEX_COUNT);
};
