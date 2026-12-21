/**
 * ContactShadowResources — one mesh body's contact-decal GPU objects, released with the rest
 * of its `MeshResources`. The bind group also holds the scene's depth view, so `drawMeshContactShadow`
 * takes it from `cachedBindGroup`, which re-makes it whenever that view changes (a resize
 * reallocates the depth texture).
 */
export type ContactShadowResources = {
  readonly texture: GPUTexture;
  readonly uniformBuffer: GPUBuffer;
};
