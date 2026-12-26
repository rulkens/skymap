// contactShadow/io.wesl -- uniforms for the projected contact-shadow box.
// 'drawMeshContactShadow' writes it through the struct layout this file declares.

struct ContactShadowUniforms {
  boxToClip: mat4x4<f32>,
  clipToBox: mat4x4<f32>,
};
