// lightTime/io.wesl — uniforms + vertex output for the light-time spheres.
//
// Only `count` sphere slots are live.

struct Sphere {
  // ro.xyz, opacity
  roOpacity: vec4<f32>,
  // c, 0, 0, 0
  c: vec4<f32>,
};

struct Uniforms {
  rayAxis: vec3<f32>,
  tanHalfY: f32,
  camRight: vec3<f32>,
  tanHalfX: f32,
  camUp: vec3<f32>,
  count: f32,
  rect: vec4<f32>,
  spheres: array<Sphere, 4>,
};
