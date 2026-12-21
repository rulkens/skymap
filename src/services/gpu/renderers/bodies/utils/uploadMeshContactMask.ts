import type { ContactShadowResources } from '../../../../../@types/rendering/ContactShadowResources';
import { CONTACT_SHADOW_UNIFORMS } from '../data/contactShadowUniforms';

/**
 * A body's contact mask and its uniform buffer. No mip chain: the contact-shadows pass samples
 * mip 0 only. RENDER_ATTACHMENT is still required: copyExternalImageToTexture rejects a
 * destination without it, which silently leaves the mask all zeros.
 */
export function uploadMeshContactMask(
  device: GPUDevice,
  id: string,
  src: ImageBitmap,
): ContactShadowResources {
  const texture = device.createTexture({
    label: `meshBody-contact-${id}`,
    size: [src.width, src.height, 1],
    format: 'r8unorm',
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });
  device.queue.copyExternalImageToTexture({ source: src }, { texture }, [src.width, src.height, 1]);
  const uniformBuffer = device.createBuffer({
    label: `meshBody-contact-uniform-${id}`,
    size: CONTACT_SHADOW_UNIFORMS.size,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  return { texture, uniformBuffer };
}
