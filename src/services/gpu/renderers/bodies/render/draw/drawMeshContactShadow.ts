import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { ContactShadowUniformValues } from '../../@types/ContactShadowUniformValues';
import type { MeshBodyDef } from '../../@types/MeshBodyDef';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { CONTACT_SHADOW_UNIFORMS } from '../../data/contactShadowUniforms';
import { MESH_CONTACT_VERTEX_COUNT } from '../../data/meshContactVertexCount';
import { MESH_CONTACT_LAYOUT } from '../layouts/meshContactLayout';

/**
 * Multiply `id`'s contact mask onto the target where `depthView`'s scene falls inside its box;
 * nothing for a body without one. Its own buffer per body, written right before its draw (the
 * `drawMeshBody` rule).
 */
export function drawMeshContactShadow(
  pass: GPURenderPassEncoder,
  mesh: Ready<MeshBodyDef>,
  id: string,
  uniforms: ContactShadowUniformValues,
  depthView: GPUTextureView,
): void {
  const { device, pipelines, resources } = mesh;
  const contact = resources.meshes.get(id)?.contactShadow;
  if (contact === undefined) return;
  writeUniforms(CONTACT_SHADOW_UNIFORMS, resources.contactScratch, uniforms);
  device.queue.writeBuffer(
    contact.uniformBuffer,
    0,
    resources.contactScratch as GPUAllowSharedBufferSource,
  );
  pass.setPipeline(pipelines.contact);
  pass.setBindGroup(
    0,
    cachedBindGroup(
      device,
      MESH_CONTACT_LAYOUT,
      contact.uniformBuffer,
      contact.texture,
      resources.lutSampler,
      depthView,
    ),
  );
  pass.draw(MESH_CONTACT_VERTEX_COUNT);
}
